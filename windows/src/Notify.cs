using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Media;
using System.Runtime.CompilerServices;
using System.Security;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;
using Windows.Data.Xml.Dom;
using Windows.Foundation.Metadata;
using Windows.UI.Notifications;

namespace Zagrozy
{
    /// <summary>Звичайні сповіщення Windows: лишаються в центрі сповіщень і зникають, щойно ціль завершена.</summary>
    static class Toasts
    {
        const string AUMID = "ua.zagrozy.map", GROUP = "zagroza";
        public const string SCHEME = "zagrozy-map";
        static ToastNotifier n;

        /// <summary>Назва й значок для центру сповіщень і адреса zagrozy-map:, якою Windows повертає натискання на сповіщення. Усе — лише для цього користувача Windows.</summary>
        public static void Register()
        {
            try
            {
                string exe = Application.ExecutablePath, png = Path.Combine(Path.GetDirectoryName(exe), "icon.png");
                using (RegistryKey k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\AppUserModelId\" + AUMID))
                {
                    k.SetValue("DisplayName", "Карта загроз");
                    if (File.Exists(png)) k.SetValue("IconUri", png);
                }
                using (RegistryKey k = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + SCHEME))
                {
                    k.SetValue("", "URL:Карта загроз"); k.SetValue("URL Protocol", "");
                    using (RegistryKey i = k.CreateSubKey("DefaultIcon")) i.SetValue("", "\"" + exe + "\",0");
                    using (RegistryKey c = k.CreateSubKey(@"shell\open\command")) c.SetValue("", "\"" + exe + "\" " + (Sait.Test ? "--server " + Sait.Base.GetLeftPart(UriPartial.Authority) + " " : "") + "\"%1\"");
                }
                n = ToastNotificationManager.CreateToastNotifier(AUMID);
                Log.Write("сповіщення Windows: " + State);
            }
            catch (Exception e) { n = null; Log.Write("сповіщення Windows недоступні: " + e.Message); }
        }

        static string State { get { try { return n.Setting.ToString(); } catch (Exception e) { return "? " + e.Message; } } }

        /// <summary>false — Windows не покаже сповіщення (їх вимкнено для програми чи для всіх), тоді програма показує своє вікно.</summary>
        public static bool Works
        {
            get { if (n == null) return false; try { return n.Setting == NotificationSetting.Enabled; } catch (Exception) { return true; } }      // про ще не показані сповіщення Windows часом не знає — пробуємо
        }
        /// <summary>У Windows 11 увімкнено «Не турбувати»: сповіщення ляже в центр мовчки. Windows 10 про це програмам не каже.</summary>
        public static bool Dnd
        {
            get { try { return ApiInformation.IsPropertyPresent("Windows.UI.Notifications.ToastNotificationManagerForUser", "NotificationMode") && Mode(); } catch (Exception) { return false; } }
        }
        [MethodImpl(MethodImplOptions.NoInlining)] static bool Mode() { return ToastNotificationManager.GetDefault().NotificationMode != ToastNotificationMode.Unrestricted; }
        /// <summary>Windows узяла сповіщення, але не показала: програма показує своє вікно.</summary>
        public static Action<string, string, string> Failed;

        static string Tag(string id) { using (SHA1 h = SHA1.Create()) return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(id)), 0, 8).Replace("-", ""); }

        /// <param name="id">чиє сповіщення: нове з тим самим id замінює старе</param>
        /// <param name="open">що відкрити після натискання</param>
        /// <param name="quiet">лише в центр сповіщень, без спливання й звуку (коли про це вже каже червоне вікно)</param>
        public static bool Show(string id, string title, string text, string open, bool quiet = false)
        {
            if (!Works) return false;
            try
            {
                var x = new XmlDocument();
                x.LoadXml("<toast activationType=\"protocol\" launch=\"" + SecurityElement.Escape(SCHEME + ":" + open) + "\"><visual><binding template=\"ToastGeneric\"><text>" + Clean(title) + "</text><text>" + Clean(text)
                    + "</text></binding></visual><audio " + (quiet ? "silent=\"true\"" : "src=\"ms-winsoundevent:Notification.Reminder\"") + "/></toast>");
                var t = new ToastNotification(x) { Tag = Tag(id), Group = GROUP, SuppressPopup = quiet, ExpirationTime = DateTimeOffset.Now.AddHours(3) };
                if (!quiet) t.Failed += (s, e) => { Log.Write("Windows не показала сповіщення: " + (e.ErrorCode == null ? "" : e.ErrorCode.Message)); Failed?.Invoke(id, title, text); };
                n.Show(t);
                return true;
            }
            catch (Exception e) { Log.Write("сповіщення не показалось: " + e.Message); return false; }
        }
        static string Clean(string s) { return SecurityElement.Escape(new string((s ?? "").Where(c => c >= 32 && c != '\uFFFE' && c != '\uFFFF').ToArray())); }

        public static void Remove(string id) { try { ToastNotificationManager.History.Remove(Tag(id), GROUP, AUMID); } catch (Exception) { } }
        public static void Clear() { try { ToastNotificationManager.History.Clear(AUMID); } catch (Exception) { } }
    }

    /// <summary>Гучний сигнал: до 12 секунд або доки людина не відповість.</summary>
    static class Siren
    {
        static SoundPlayer p; static Timer t;
        public static bool Playing { get; private set; }
        public static void Play(int ms = 12000)
        {
            Stop();
            try
            {
                if (p == null) { p = new SoundPlayer(Ui.Res("tryvoha.wav")); p.Load(); }
                p.PlayLooping(); Playing = true;
                t = new Timer { Interval = ms }; t.Tick += (s, e) => Stop(); t.Start();
            }
            catch (Exception e) { Log.Write("звук не відтворився: " + e.Message); }
        }
        public static void Stop()
        {
            if (t != null) { t.Dispose(); t = null; }
            if (Playing) { Playing = false; try { p.Stop(); } catch (Exception) { } }
        }
    }

    /// <summary>Вікно «дуже близько»: поверх усіх програм угорі екрана, не забирає клавіатуру, зникає саме, коли ціль завершена.</summary>
    sealed class Banner : Form
    {
        sealed class Item { public string Id, Title, Text; public bool Red; }
        readonly List<Item> items = new List<Item>();
        readonly Btn ok = new Btn { Text = "Зрозуміло", Fill = Color.FromArgb(0x3a, 0xff, 0xff, 0xff), Over = Color.FromArgb(0x55, 0xff, 0xff, 0xff) }, open = new Btn { Text = "Показати на карті" };
        readonly Font big = Ui.F(15, true), small = Ui.F(10.5);
        readonly Timer top = new Timer { Interval = 2000 };
        public event Action<string> Open_;

        public Banner()
        {
            FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; TopMost = true; Text = "Карта загроз: дуже близько";
            AutoScaleMode = AutoScaleMode.None; SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint, true);
            BackColor = Ui.Red; open.Fill = Color.White; open.Over = Color.FromArgb(0xff, 0xe4, 0xe7); open.ForeColor = Color.FromArgb(0x8a, 0x0c, 0x1e);
            ok.Font = open.Font = Ui.F(10.5, true);
            Controls.Add(open); Controls.Add(ok);
            ok.Click += (s, e) => Dismiss();
            open.Click += (s, e) => { string id = items.Count > 0 ? items[0].Id : ""; Dismiss(); Open_?.Invoke(id); };
            top.Tick += (s, e) => { if (Visible) Native.SetWindowPos(Handle, Native.TOPMOST, 0, 0, 0, 0, Native.NOSIZE | Native.NOMOVE | Native.NOACTIVATE); };
        }

        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams { get { CreateParams c = base.CreateParams; c.ExStyle |= 0x08000000 | 0x00000008 | 0x00000080; c.ClassStyle |= 0x20000; return c; } }   // NOACTIVATE, TOPMOST, TOOLWINDOW, тінь

        public void Add(string id, string title, string text, bool red)
        {
            items.RemoveAll(x => x.Id == id);
            items.Insert(0, new Item { Id = id, Title = title, Text = text, Red = red });
            Place_();
        }
        public bool Has(string id) { return items.Any(x => x.Id == id); }
        public void Remove(string id)
        {
            if (items.RemoveAll(x => x.Id == id) == 0) return;
            if (!items.Any(x => x.Red)) Siren.Stop();
            if (items.Count == 0) Hide_(); else Place_();
        }
        public void Dismiss() { items.Clear(); Siren.Stop(); Hide_(); }
        void Hide_() { top.Stop(); Hide(); }

        void Place_()
        {
            Screen sc = Screen.FromPoint(Cursor.Position);
            IntPtr h = Handle;                          // створює вікно, щоб знати масштаб екрана
            int s(double v) => Ui.S(this, v);
            int w = Math.Min(s(600), sc.WorkingArea.Width - s(24)), rows = Math.Min(3, items.Count), hh = s(18) + rows * s(58) + (items.Count > 3 ? s(24) : 0) + s(56);
            BackColor = items.Any(x => x.Red) ? Ui.Red : Color.FromArgb(0xb8, 0x62, 0x08);
            int bw = s(176), bh = s(36), by = hh - bh - s(16);
            open.SetBounds(s(20), by, bw, bh); ok.SetBounds(s(20) + bw + s(10), by, s(130), bh);
            Bounds = new Rectangle(sc.WorkingArea.X + (sc.WorkingArea.Width - w) / 2, sc.WorkingArea.Y + s(14), w, hh);
            using (GraphicsPath p = Ui.Round(new RectangleF(0, 0, w, hh), s(24))) Region = new Region(p);
            if (!Visible) Show();
            Native.SetWindowPos(Handle, Native.TOPMOST, 0, 0, 0, 0, Native.NOSIZE | Native.NOMOVE | Native.NOACTIVATE | Native.SHOWWINDOW);
            top.Start(); Invalidate(); Update();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            using (var b = new SolidBrush(BackColor)) g.FillRectangle(b, ClientRectangle);
            int s(double v) => Ui.S(this, v);
            int y = s(16);
            const TextFormatFlags f = TextFormatFlags.NoPrefix | TextFormatFlags.EndEllipsis | TextFormatFlags.SingleLine;
            foreach (Item i in items.Take(3))
            {
                TextRenderer.DrawText(g, i.Title, big, new Rectangle(s(20), y, Width - s(40), s(32)), Color.White, f);
                TextRenderer.DrawText(g, i.Text, small, new Rectangle(s(21), y + s(31), Width - s(42), s(24)), Color.FromArgb(0xff, 0xe9, 0xec), f);
                y += s(58);
            }
            if (items.Count > 3) TextRenderer.DrawText(g, "і ще " + (items.Count - 3), small, new Rectangle(s(21), y, Width - s(42), s(22)), Color.White, f);
        }
    }
}
