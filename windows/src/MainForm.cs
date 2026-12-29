using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Zagrozy
{
    /// <summary>Вікно з картою. Сторінка живе, лише поки вікно видно: згорнуте надовго або закрите нічого не завантажує.</summary>
    sealed class MainForm : Form
    {
        const int PARK = 10 * 60000;                       // стільки згорнуте вікно тримає сторінку, далі вона звільняє пам'ять і трафік
        readonly Prefs prefs;
        WebView2 web; bool ready, opening, full; int gen, fails;
        string pending;                                    // яку ціль показати, щойно карта відкриється
        bool hroms;                                        // відкрити на карті вибір громад для сповіщень
        readonly Panel cover = new Panel { Dock = DockStyle.Fill, BackColor = Ui.Bg };
        readonly Label msg = new Label { ForeColor = Ui.Fg, TextAlign = ContentAlignment.MiddleCenter, BackColor = Ui.Bg };
        readonly Btn act = new Btn { Visible = false, Lit = true };
        readonly Timer retry = new Timer { Interval = 5000 }, park = new Timer { Interval = PARK };
        Action onAct;
        Rectangle was; FormWindowState wasState;
        public Action<object> FromPage; public Action Settings, Loaded;      // Loaded — карта вперше відкрилась або стало ясно, що зараз не відкриється

        public MainForm(Prefs p)
        {
            prefs = p;
            Text = "Карта загроз Нікопольщини"; Icon = Ui.AppIcon(32); BackColor = Ui.Bg; AutoScaleMode = AutoScaleMode.None; KeyPreview = true;
            MinimumSize = new Size(420, 480);
            Rectangle wa = Screen.PrimaryScreen.WorkingArea; var r = new Rectangle(p.X, p.Y, p.W, p.H);
            StartPosition = FormStartPosition.Manual;
            if (p.W > 200 && p.H > 200 && Screen.AllScreens.Any(s => { Rectangle i = Rectangle.Intersect(s.WorkingArea, r); return i.Width > 120 && i.Height > 80; })) Bounds = r;
            else { int w = Math.Min(wa.Width, Math.Max(1000, wa.Width * 82 / 100)), h = Math.Min(wa.Height, Math.Max(660, wa.Height * 86 / 100)); Bounds = new Rectangle(wa.X + (wa.Width - w) / 2, wa.Y + (wa.Height - h) / 2, w, h); }
            if (p.Max) WindowState = FormWindowState.Maximized;
            cover.Controls.Add(msg); cover.Controls.Add(act); Controls.Add(cover);
            cover.Resize += (s, e) => LayCover();
            act.Click += (s, e) => onAct?.Invoke();
            retry.Tick += (s, e) => { retry.Stop(); Go(); };
            park.Tick += (s, e) => { park.Stop(); if (WindowState == FormWindowState.Minimized) { Log.Write("вікно згорнуте: сторінку звільнено"); Drop(); } };
        }

        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Native.DarkTitle(this); }
        protected override void OnShown(EventArgs e) { base.OnShown(e); Wake(); }

        void LayCover()
        {
            msg.Font = Ui.F(12); act.Font = Ui.F(10.5, true);
            int w = Math.Min(cover.Width - 40, Ui.S(this, 560)), h = Ui.S(this, 130), y = (cover.Height - h) / 2 - Ui.S(this, 30);
            msg.SetBounds((cover.Width - w) / 2, y, w, h);
            act.SetBounds((cover.Width - Ui.S(this, 280)) / 2, y + h + Ui.S(this, 10), Ui.S(this, 280), Ui.S(this, 42));
        }
        void Cover(string text, string button = null, Action a = null)
        {
            msg.Text = text; onAct = a; act.Text = button ?? ""; act.Visible = button != null;
            LayCover(); cover.Visible = true; cover.BringToFront();
        }

        string Url(string id) { return Sait.Base + (string.IsNullOrEmpty(id) ? "" : "?e=" + Uri.EscapeDataString(id)); }

        /// <summary>Показати вікно; id — одразу відкрити цю ціль.</summary>
        public void Open(string id)
        {
            if (!string.IsNullOrEmpty(id)) pending = id;
            if (!Visible) Show();
            if (WindowState == FormWindowState.Minimized) Native.ShowWindow(Handle, 9);
            Activate(); Native.SetForegroundWindow(Handle);
            Wake();
        }

        /// <summary>Показати на карті, де вибирають громади для сповіщень.</summary>
        public void OpenHroms() { hroms = true; Open(null); }

        void Wake()
        {
            park.Stop();
            if (web == null) { Create(); return; }
            web.Visible = true;
            if (ready && !cover.Visible) Target(); else if (ready && !retry.Enabled && fails > 0) Go();
        }

        async void Target()
        {
            string id = pending; bool h = hroms; hroms = false;
            try { if (h) await web.CoreWebView2.ExecuteScriptAsync("window.APPset&&APPset()"); }
            catch (Exception e) when (e is InvalidOperationException || e is System.Runtime.InteropServices.COMException) { }
            if (string.IsNullOrEmpty(id) || web == null) return; pending = null;
            try { await web.CoreWebView2.ExecuteScriptAsync("(id=>{try{openDetail(id)}catch(e){location.href='/?e='+encodeURIComponent(id)}})(" + Json.Quote(id) + ")"); }
            catch (Exception e) when (e is InvalidOperationException || e is System.Runtime.InteropServices.COMException) { }
        }

        async void Create()
        {
            if (opening) return;
            opening = true; ready = false; int my = ++gen;
            Cover("Відкриваю карту…");
            var w = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Ui.Bg };
            web = w; Controls.Add(w); cover.BringToFront();
            try
            {
                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Sait.Local, "WebView2"),
                    new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required" + (Sait.Test ? " --remote-debugging-port=9222" : ""), "uk"));      // звук тривог на сторінці — без попереднього клацання
                if (my != gen) return;
                await w.EnsureCoreWebView2Async(env);
                if (my != gen) return;
                Setup(w.CoreWebView2);
                await w.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(Ui.ResText("storinka.js").Replace("%ORIGIN%", Sait.Base.GetLeftPart(UriPartial.Authority)));
                if (my != gen) return;
                ready = true;
                Log.Write("вікно карти: WebView2 " + env.BrowserVersionString);
                Go();
            }
            catch (WebView2RuntimeNotFoundException)
            {
                Log.Write("немає WebView2");
                Cover("Щоб показувати карту, потрібен безкоштовний компонент Microsoft Edge WebView2. На цьому комп'ютері його немає.\n\nЗавантажте його з сайту Microsoft, встановіть і відкрийте карту ще раз. Сповіщення працюють і без нього.",
                    "Завантажити з сайту Microsoft", () => Out("https://go.microsoft.com/fwlink/p/?LinkId=2124703"));
                Dump(); Loaded?.Invoke();
            }
            catch (Exception e) when (!(e is OutOfMemoryException))
            {
                if (my != gen) return;
                Log.Write("вікно карти не створилось: " + e);
                Cover("Карта не відкрилась.\n\n" + e.Message, "Спробувати ще раз", () => { Dump(); Create(); });
            }
            finally { opening = false; if (my != gen && Visible && WindowState != FormWindowState.Minimized && web == null) Create(); }
        }

        void Setup(CoreWebView2 c)
        {
            CoreWebView2Settings s = c.Settings;
            s.AreDevToolsEnabled = Sait.Test; s.IsStatusBarEnabled = false; s.AreHostObjectsAllowed = false; s.IsPasswordAutosaveEnabled = false; s.IsGeneralAutofillEnabled = false;
            s.IsBuiltInErrorPageEnabled = false; s.IsSwipeNavigationEnabled = false;
            c.ContextMenuRequested += (o, e) => { CoreWebView2ContextMenuTarget t = e.ContextMenuTarget; if (!t.HasSelection && !t.IsEditable && !t.HasLinkUri) e.Handled = true; };      // на карті права кнопка — меню самої карти
            c.NewWindowRequested += (o, e) => { e.Handled = true; if (e.IsUserInitiated) Out(e.Uri); };                                  // Telegram, канали, банка — у звичайному браузері
            c.NavigationStarting += (o, e) => { if (Sait.Ours(e.Uri) || e.Uri.StartsWith("about:", StringComparison.Ordinal)) return; e.Cancel = true; if (e.IsUserInitiated) Out(e.Uri); };
            c.NavigationCompleted += (o, e) =>
            {
                if (o != web?.CoreWebView2) return;
                if (e.IsSuccess) { fails = 0; cover.Visible = false; Target(); Loaded?.Invoke(); return; }
                if (e.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
                fails++;
                Log.Write("сторінка карти не відкрилась: " + e.WebErrorStatus + " " + e.HttpStatusCode);
                Cover("Немає з'єднання з картою.\n\nПробую ще раз кожні кілька секунд…", "Спробувати зараз", Go);
                Loaded?.Invoke();
                retry.Interval = Math.Min(30000, 5000 * Math.Min(6, fails)); retry.Stop(); retry.Start();
            };
            c.PermissionRequested += (o, e) =>
            {
                if (e.PermissionKind == CoreWebView2PermissionKind.Geolocation && Sait.Ours(e.Uri))
                {
                    CoreWebView2Deferral d = e.GetDeferral();
                    BeginInvoke((Action)(() =>
                    {
                        using (d)
                        {
                            bool yes = MessageBox.Show(this, "Дозволити карті показати, де цей комп'ютер?\n\nWindows визначає місце за Wi-Fi й інтернетом, тож воно може бути неточним.", "Карта загроз", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
                            e.State = yes ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny; e.SavesInProfile = yes;
                        }
                    }));
                }
                else if (e.PermissionKind == CoreWebView2PermissionKind.Notifications || e.PermissionKind == CoreWebView2PermissionKind.Camera || e.PermissionKind == CoreWebView2PermissionKind.Microphone) { e.State = CoreWebView2PermissionState.Deny; e.SavesInProfile = false; }
            };
            c.WebMessageReceived += (o, e) =>
            {
                if (!Sait.Ours(e.Source)) return;
                string m; try { m = e.TryGetWebMessageAsString(); } catch (ArgumentException) { return; }
                if (m == "settings") { Settings?.Invoke(); return; }
                try { FromPage?.Invoke(Json.Parse(m)); } catch (FormatException) { }
            };
            c.ProcessFailed += (o, e) =>
            {
                Log.Write("збій сторінки: " + e.ProcessFailedKind);
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke((Action)(() => { Drop(); if (Visible && WindowState != FormWindowState.Minimized) Create(); }));
                else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) BeginInvoke((Action)Go);
            };
            c.ContainsFullScreenElementChanged += (o, e) => { if (o == web?.CoreWebView2) Full(web.CoreWebView2.ContainsFullScreenElement); };
        }

        void Full(bool on)
        {
            if (on == full) return;
            full = on;
            if (on) { wasState = WindowState; was = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; Bounds = Screen.FromHandle(Handle).Bounds; }
            else { FormBorderStyle = FormBorderStyle.Sizable; Bounds = was; WindowState = wasState; }
        }

        /// <summary>Відкрити карту (заново).</summary>
        public void Go()
        {
            retry.Stop();
            if (!ready || web?.CoreWebView2 == null) return;
            string id = pending; pending = null;
            try { web.CoreWebView2.Navigate(Url(id)); } catch (Exception e) when (e is InvalidOperationException || e is System.Runtime.InteropServices.COMException) { Log.Write("перехід: " + e.Message); Drop(); Create(); }
        }
        public void ReloadMap() { if (web == null) { if (Visible) Create(); } else if (ready) { Cover("Відкриваю карту…"); Go(); } }
        /// <summary>З'явився інтернет — не чекаємо наступної спроби.</summary>
        public void LinkUp() { if (retry.Enabled) Go(); }

        static void Out(string url)
        {
            Uri u;
            if (!Uri.TryCreate(url, UriKind.Absolute, out u) || u.Scheme != "https" && u.Scheme != "http" && u.Scheme != "tg" && u.Scheme != "tel" && u.Scheme != "mailto") return;
            try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch (Exception e) { Log.Write("посилання не відкрилось: " + e.Message); }
        }

        void Dump() { WebView2 w = web; web = null; ready = false; if (w != null) { Controls.Remove(w); try { w.Dispose(); } catch (Exception e) { Log.Write("закриття сторінки: " + e.Message); } } }
        /// <summary>Закрити сторінку зовсім: ні пам'яті, ні трафіку.</summary>
        public void Drop() { gen++; retry.Stop(); park.Stop(); fails = 0; Full(false); Dump(); }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (web == null && WindowState != FormWindowState.Minimized && Visible && IsHandleCreated && !opening && !act.Visible) { BeginInvoke((Action)(() => { if (web == null && Visible && WindowState != FormWindowState.Minimized) Create(); })); return; }
            if (web == null) return;
            if (WindowState == FormWindowState.Minimized) { web.Visible = false; park.Stop(); park.Start(); }        // сторінка знає, що її не видно, і стишується
            else if (!web.Visible) { web.Visible = true; park.Stop(); }
        }

        public void Remember()
        {
            Rectangle r = full ? was : WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            prefs.X = r.X; prefs.Y = r.Y; prefs.W = r.Width; prefs.H = r.Height; prefs.Max = full ? wasState == FormWindowState.Maximized : WindowState == FormWindowState.Maximized;
        }
    }
}
