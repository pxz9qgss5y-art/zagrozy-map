using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Net.NetworkInformation;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Zagrozy
{
    /// <summary>Програма в цілому: значок біля годинника, стеження за потоком, сповіщення й вікна.</summary>
    sealed class App : ApplicationContext
    {
        static readonly TimeSpan Silence = TimeSpan.FromMinutes(3);          // без зв'язку довше — кажемо про це
        readonly Control ui = new Control();
        readonly Prefs p = Prefs.Load();
        readonly Feed feed = new Feed();
        readonly Locator loc;
        readonly NotifyIcon tray = new NotifyIcon();
        readonly Banner banner = new Banner();
        readonly Timer tick = new Timer { Interval = 5000 };
        readonly ToolStripMenuItem mState = new ToolStripMenuItem { Enabled = false }, mWatch = new ToolStripMenuItem { Enabled = false }, mOn = new ToolStripMenuItem("Сповіщати про загрози");
        readonly HashSet<string> summed = new HashSet<string>();              // чиї загрози в одному спільному сповіщенні
        Guard guard = new Guard();
        List<Threat> last; MainForm main; SettingsForm set;
        bool link, ever, toldLost, quitting; DateTime lostAt = DateTime.UtcNow; string icon = "";

        public App(string[] args)
        {
            ui.CreateControl(); IntPtr h = ui.Handle;
            Toasts.Register(); Toasts.Clear();                                // сповіщення з минулого запуску вже ніхто не прибере
            loc = new Locator(ui) { Changed = () => { Recheck(); Paint_(); } };
            feed.OnEvents = json => { List<Threat> l; try { l = Threat.ParseAll(json); } catch (FormatException e) { Log.Write("перелік не прочитався: " + e.Message); return; } Post(() => { if (!p.On || !link) return; last = l; Recheck(); Paint_(); }); };
            feed.OnLink = ok => Post(() => Link(ok));

            var menu = new ContextMenuStrip();
            var open = new ToolStripMenuItem("Відкрити карту", null, (s, e) => ShowMap(null)); open.Font = new Font(open.Font, FontStyle.Bold);
            mOn.Click += (s, e) => Change(() => p.On = !p.On);
            menu.Items.AddRange(new ToolStripItem[] { mState, mWatch, new ToolStripSeparator(), open, new ToolStripMenuItem("Налаштування", null, (s, e) => ShowSettings()), mOn, new ToolStripSeparator(), new ToolStripMenuItem("Вийти (сповіщень не буде)", null, (s, e) => Quit()) });
            menu.Opening += (s, e) => { mOn.Checked = p.On; mState.Text = StatusLine(); mWatch.Text = WatchLine(); };
            tray.ContextMenuStrip = menu;
            tray.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) ShowMap(null); };
            banner.Open_ += id => ShowMap(last != null && last.Any(t => t.Id == id) ? id : null);
            Toasts.Failed = (id, title, text) => Post(() => Own(id, title, text));
            tick.Tick += (s, e) => Tick();
            Paint_(); tray.Visible = true; tick.Start();

            SystemEvents.PowerModeChanged += Power; NetworkChange.NetworkAvailabilityChanged += Net;
            Log.Write("запуск " + Sait.Version + (Sait.Test ? " (перевірка: " + Sait.Base + ")" : ""));
            if (p.On) feed.Start();
            loc.Set(p.Geo && p.On);
            Command(args.Length == 0 ? "show" : args[0], true);
        }

        public void Run(string c) { Post(() => Command(c)); }
        void Post(Action a) { try { ui.BeginInvoke(a); } catch (InvalidOperationException) { } }
        void Power(object s, PowerModeChangedEventArgs e) { if (e.Mode == PowerModes.Resume) Post(() => { lostAt = DateTime.UtcNow; Log.Write("комп'ютер прокинувся"); if (p.On) feed.Kick(); }); }
        void Net(object s, NetworkAvailabilityEventArgs e) { if (e.IsAvailable) Post(() => { if (p.On && !link) feed.Kick(); }); }

        /// <summary>Наказ від ярлика, сповіщення чи другого запуску програми.</summary>
        public void Command(string c, bool first = false)
        {
            c = c ?? "";
            if (c.StartsWith(Toasts.SCHEME + ":", StringComparison.OrdinalIgnoreCase)) c = c.Substring(Toasts.SCHEME.Length + 1).Trim('/');
            if (c == "tray" || c == "--tray") { if (!p.On && first) ShowMap(null); return; }
            if (c == "settings" || c == "--settings") { ShowSettings(); return; }
            if (c == "quit" || c == "--quit") { Quit(); return; }
            string id = null;
            if (c.StartsWith("target/", StringComparison.Ordinal)) { id = Uri.UnescapeDataString(c.Substring(7)); if (id.Length > 200) id = null; }
            ShowMap(id);
        }

        // ---------- вікна ----------
        public void ShowMap(string id)
        {
            if (main == null)
            {
                main = new MainForm(p) { FromPage = o => { if (p.FromPage(o)) { Log.Write("місць на карті: " + p.Places.Count + ", громад: " + (p.Hroms.Count == 0 ? "не вибрано" : string.Join(", ", p.Hroms)) + (p.Quiet ? ", тихі години" : "")); Recheck(); Paint_(); } }, Settings = ShowSettings };
                main.FormClosing += Closing;
                if (!p.Intro) main.Loaded = Intro;
            }
            main.Open(id);
        }

        void Intro()
        {
            if (main != null) main.Loaded = null;
            Post(() =>
            {
                if (p.Intro || main == null || !main.Visible) return;
                p.Intro = true; p.Save();
                bool more; using (var f = new IntroForm()) { f.ShowDialog(main); more = f.WantSettings; }
                if (more) ShowSettings();
            });
        }

        void Closing(object s, FormClosingEventArgs e)
        {
            main.Remember(); p.Save();
            if (quitting) return;
            if (e.CloseReason == CloseReason.WindowsShutDown || e.CloseReason == CloseReason.ApplicationExitCall) { quitting = true; Post(Quit); return; }
            e.Cancel = true;
            if (!p.On) { Post(Quit); return; }                               // сповіщення вимкнено — у фоні робити нічого
            main.Hide(); main.Drop();
            Log.Write("вікно карти закрито, стежу далі");
            if (!p.Told)
            {
                p.Told = true; p.Save();
                Say("bg", "Карта закрита, а сповіщення працюють", "Значок програми лишився біля годинника. Щоб вийти зовсім, натисніть його правою кнопкою й оберіть «Вийти».", "show");
            }
        }

        public void ShowSettings()
        {
            if (set == null) { set = new SettingsForm(this, p); set.FormClosed += (s, e) => { set.Dispose(); set = null; }; set.Show(); }
            else set.RefreshState();
            set.Activate(); Native.SetForegroundWindow(set.Handle);
        }
        public void ShowHroms() { ShowMap(null); main.OpenHroms(); }
        public void ReloadMap() { if (main != null && main.Visible) main.ReloadMap(); else ShowMap(null); }

        public void Change(Action a)
        {
            bool was = p.On;
            a(); p.Save();
            if (was != p.On)
            {
                Log.Write(p.On ? "сповіщення увімкнено" : "сповіщення вимкнено");
                guard = new Guard(); last = null; summed.Clear(); link = false; ever = false; toldLost = false; lostAt = DateTime.UtcNow; banner.Dismiss(); Toasts.Clear();
                if (p.On) feed.Start(); else feed.Stop();
            }
            loc.Set(p.Geo && p.On);
            Recheck(); Paint_();
        }

        void Quit()
        {
            if (tick.Enabled) Log.Write("вихід");
            quitting = true; tick.Stop(); feed.Stop(); loc.Set(false); Siren.Stop(); banner.Hide(); Toasts.Clear();
            SystemEvents.PowerModeChanged -= Power; NetworkChange.NetworkAvailabilityChanged -= Net;
            tray.Visible = false;
            if (main != null) { main.Drop(); main.Close(); }
            ExitThread();
        }

        // ---------- стеження ----------
        Guard.Rules Rules() { return new Guard.Rules { All = p.All, Radius = p.Radius, Me = loc.Me, WaitingLoc = loc.Waiting, Places = p.Places, Hroms = p.Hroms, Quiet = p.QuietNow }; }

        void Recheck() { if (p.On && last != null) Notify(guard.Handle(last, Rules(), DateTime.UtcNow)); }

        void Link(bool ok)
        {
            if (!p.On) return;
            if (ok) { link = ever = true; if (toldLost) { toldLost = false; Toasts.Remove("link"); banner.Remove("link"); } main?.LinkUp(); }
            else { if (link) lostAt = DateTime.UtcNow; link = false; last = null; guard.LinkLost(); }       // застарілий перелік не переглядаємо: після з'єднання сервер надішле свіжий
            Paint_();
        }

        bool quietWas;
        void Tick()
        {
            if (!p.On) return;
            foreach (string id in guard.Sweep(DateTime.UtcNow)) Gone(id);
            bool q = p.QuietNow; if (q != quietWas) { quietWas = q; Recheck(); }                             // тихі години скінчились — про те, що ще летить, сповіщаємо
            if (!link && !toldLost && DateTime.UtcNow - lostAt > Silence)
            {
                toldLost = true; Log.Write("немає зв'язку понад 3 хвилини, кажу про це");
                Say("link", "Немає зв'язку з картою", "Сповіщення про загрози зараз не надходять. Програма з'єднається сама, щойно з'явиться інтернет.", "show");
            }
            Paint_();
        }

        void Gone(string id)
        {
            banner.Remove(id); Toasts.Remove(id);
            if (summed.Remove(id) && summed.Count == 0) { Toasts.Remove("sum"); banner.Remove("sum"); }
            Log.Write("відбій " + id);
        }

        void Notify(Guard.Step s)
        {
            foreach (string id in s.Gone) Gone(id);
            if (s.New.Count == 0) return;
            foreach (Alert a in s.New) Log.Write("сповіщення " + a.Threat.Id + " · рівень " + a.Hit.Level + " · " + a.Title + " · " + a.Text);
            List<Alert> hot = s.New.Where(a => a.Hit.Level == Near.VERY && p.Loud).OrderByDescending(a => a.Hit.Dist).ToList(), rest = s.New.Except(hot).OrderByDescending(a => a.Hit.Level).ThenBy(a => a.Hit.Dist < 0 ? double.MaxValue : a.Hit.Dist).ToList();
            foreach (Alert a in hot) { banner.Add(a.Threat.Id, a.Title, a.Text, true); Toasts.Show(a.Threat.Id, a.Title, a.Text, "target/" + Uri.EscapeDataString(a.Threat.Id), true); }
            if (hot.Count > 0) Siren.Play();
            if (rest.Count > 3)                                               // програму щойно відкрили посеред нальоту: одне сповіщення замість десятка
            {
                foreach (Alert a in rest) summed.Add(a.Threat.Id);
                Say("sum", "Активних загроз: " + rest.Count, (rest[0].Hit.Dist >= 0 ? "Найближча: " : "") + Guard.TypeName(rest[0].Threat.Type) + ", " + rest[0].Text, "show");
            }
            else foreach (Alert a in rest)
                {
                    Say(a.Threat.Id, a.Title, a.Text, "target/" + Uri.EscapeDataString(a.Threat.Id));
                    if (a.Hit.Level >= Near.CLOSE && Toasts.Works && Toasts.Dnd) { Log.Write("увімкнено «Не турбувати», показую ще й своє вікно без звуку"); banner.Add(a.Threat.Id, a.Title, a.Text, false); }
                }
        }

        /// <summary>Звичайне сповіщення Windows, а якщо їх вимкнено — власне вікно.</summary>
        void Say(string id, string title, string text, string open)
        {
            if (Toasts.Show(id, title, text, open)) return;
            Own(id, title, text);
        }
        void Own(string id, string title, string text)
        {
            if (quitting) return;
            Log.Write("Windows не показує сповіщення, показую своє вікно");
            banner.Add(id, title, text, false);
            System.Media.SystemSounds.Exclamation.Play();
        }

        public void TestAlert()
        {
            Say("test", "Сповіщення працюють", "Так виглядатиме звичайне попередження про загрозу. Це перевірка.", "show");
            banner.Add("test2", "Перевірка: дуже близько!", "Так виглядатиме загроза ближче ніж за 2 км. Зараз це лише перевірка.", true);
            Siren.Play(5000);
            Log.Write("перевірка сповіщень");
        }

        // ---------- стан ----------
        public string StatusLine()
        {
            if (!p.On) return "Сповіщення вимкнено";
            if (!link) return ever || DateTime.UtcNow - lostAt > TimeSpan.FromSeconds(20) ? "Немає зв'язку, з'єднуюсь…" : "З'єднуюсь…";
            return "На зв'язку · активних загроз: " + (last == null ? 0 : guard.Active);
        }
        string WatchLine()
        {
            if (!p.On) return "Стеження зупинено";
            Guard.Rules r = Rules();
            if (r.Hroms.Count == 0 && (r.All || Guard.Nowhere(r))) return "Стежу: уся Нікопольщина" + (r.All ? "" : " (своїх місць ще немає)");
            var a = new List<string>();
            if (r.Hroms.Count > 0) a.Add(string.Join(", ", r.Hroms.Take(3)) + (r.Hroms.Count > 3 ? " і ще " + (r.Hroms.Count - 3) : ""));
            if (r.Me != null) a.Add(p.Radius + " км від комп'ютера");
            if (r.Places.Count > 0) a.Add("місця: " + string.Join(", ", r.Places.Take(3).Select(x => x.Name)) + (r.Places.Count > 3 ? " і ще " + (r.Places.Count - 3) : ""));
            return a.Count == 0 ? "Визначаю, де комп'ютер…" : "Стежу: " + string.Join(" · ", a) + (r.Quiet ? " · тихі години" : "");
        }
        public string LocState { get { return p.On || !p.Geo ? loc.State : "сповіщення вимкнено"; } }
        public bool LocDenied { get { return loc.Denied; } }

        void Paint_()
        {
            if (quitting) return;
            int n = link && p.On && last != null ? guard.Active : 0; bool hot = n > 0 && guard.Top >= Near.CLOSE, up = p.On && link;
            string k = up + "|" + hot + "|" + (n > 0);
            if (k != icon) { icon = k; Icon old = tray.Icon; tray.Icon = Ui.Tray(up, hot, n); old?.Dispose(); }
            string t = "Карта загроз\n" + StatusLine(); tray.Text = t.Length > 63 ? t.Substring(0, 63) : t;
            set?.RefreshState();
        }
    }
}
