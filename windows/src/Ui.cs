using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Zagrozy
{
    static class Native
    {
        [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
        [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);
        [DllImport("uxtheme.dll", CharSet = CharSet.Unicode)] public static extern int SetWindowTheme(IntPtr h, string app, string id);
        public static readonly IntPtr TOPMOST = new IntPtr(-1);
        public const uint NOSIZE = 1, NOMOVE = 2, NOACTIVATE = 0x10, SHOWWINDOW = 0x40;

        public static void DarkTitle(Form f)
        {
            try
            {
                int on = 1, c = ColorTranslator.ToWin32(Ui.Bg);
                if (DwmSetWindowAttribute(f.Handle, 20, ref on, 4) != 0) DwmSetWindowAttribute(f.Handle, 19, ref on, 4);
                DwmSetWindowAttribute(f.Handle, 35, ref c, 4);      // колір заголовка: лише Windows 11, на старших нічого не робить
            }
            catch (DllNotFoundException) { }
            catch (EntryPointNotFoundException) { }
        }
    }

    static class Ui
    {
        public static readonly Color Bg = Color.FromArgb(0x0b, 0x0f, 0x17), Card = Color.FromArgb(0x16, 0x1b, 0x26), Line = Color.FromArgb(0x2a, 0x31, 0x40),
            Fg = Color.FromArgb(0xee, 0xf1, 0xf6), Dim = Color.FromArgb(0x9a, 0xa3, 0xb5), Red = Color.FromArgb(0xe5, 0x2f, 0x44), Orange = Color.FromArgb(0xff, 0xa6, 0x2b),
            Green = Color.FromArgb(0x2f, 0xd0, 0x78), Teal = Color.FromArgb(0x7f, 0xdc, 0xd0);

        public static int S(Control c, double px) { return (int)Math.Round(px * c.DeviceDpi / 96.0); }
        public static Font F(double pt, bool bold = false) { return new Font(bold ? "Segoe UI Semibold" : "Segoe UI", (float)pt, FontStyle.Regular, GraphicsUnit.Point); }

        public static GraphicsPath Round(RectangleF r, float d)
        {
            var p = new GraphicsPath(); d = Math.Min(d, Math.Min(r.Width, r.Height));
            p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90); p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        public static Stream Res(string name) { return typeof(Ui).Assembly.GetManifestResourceStream(name); }
        public static string ResText(string name) { using (var r = new StreamReader(Res(name))) return r.ReadToEnd(); }
        public static Icon AppIcon(int size) { using (Stream s = Res("zagrozy.ico")) return new Icon(s, size, size); }

        /// <summary>Значок біля годинника: стрілка на темному колі; кільце бірюзове — на зв'язку, сіре — зв'язку немає або сповіщення вимкнено, червоне — загроза поруч.</summary>
        public static Icon Tray(bool link, bool hot, int n)
        {
            int z = SystemInformation.SmallIconSize.Width;
            using (var b = new Bitmap(z, z))
            {
                using (Graphics g = Graphics.FromImage(b))
                {
                    g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    float k = z / 16f;
                    Color ring = !link ? Color.FromArgb(0x8a, 0x92, 0xa3) : hot ? Red : Teal;
                    using (var f = new SolidBrush(hot && link ? Color.FromArgb(0x5a, 0x10, 0x1a) : Bg)) g.FillEllipse(f, .5f * k, .5f * k, 15 * k, 15 * k);
                    using (var p = new Pen(ring, 1.6f * k)) g.DrawEllipse(p, 1.2f * k, 1.2f * k, 13.6f * k, 13.6f * k);
                    PointF[] a = { new PointF(8 * k, 3.2f * k), new PointF(12 * k, 12 * k), new PointF(8 * k, 9.9f * k), new PointF(4 * k, 12 * k) };
                    using (var f = new SolidBrush(link ? Orange : Color.FromArgb(0x8a, 0x92, 0xa3))) g.FillPolygon(f, a);
                    if (n > 0 && link) using (var f = new SolidBrush(hot ? Color.White : Red)) g.FillEllipse(f, 10.2f * k, .2f * k, 5.6f * k, 5.6f * k);
                }
                IntPtr h = b.GetHicon();
                try { using (Icon i = Icon.FromHandle(h)) return (Icon)i.Clone(); }
                finally { Native.DestroyIcon(h); }
            }
        }
    }

    /// <summary>Перемикач, як на сторінці карти.</summary>
    sealed class Switch : Control
    {
        bool on;
        public event EventHandler Toggled;
        public bool On { get { return on; } set { if (on == value) return; on = value; AccessibilityNotifyClients(AccessibleEvents.StateChange, -1); Invalidate(); } }
        public Switch()
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw | ControlStyles.Selectable | ControlStyles.SupportsTransparentBackColor, true);
            BackColor = Color.Transparent; Cursor = Cursors.Hand; TabStop = true; AccessibleRole = AccessibleRole.CheckButton;
        }
        void Flip() { if (!Enabled) return; On = !On; Toggled?.Invoke(this, EventArgs.Empty); }
        protected override void OnClick(EventArgs e) { Focus(); Flip(); base.OnClick(e); }
        protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Space || e.KeyCode == Keys.Enter) { Flip(); e.Handled = true; } base.OnKeyDown(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
        protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override AccessibleObject CreateAccessibilityInstance() { return new Acc(this); }
        sealed class Acc : ControlAccessibleObject
        {
            readonly Switch s; public Acc(Switch s) : base(s) { this.s = s; }
            public override AccessibleStates State { get { return base.State | (s.On ? AccessibleStates.Checked : AccessibleStates.None); } }
            public override string DefaultAction { get { return s.On ? "Вимкнути" : "Увімкнути"; } }
            public override void DoDefaultAction() { s.Flip(); }
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias;
            var r = new RectangleF(1.5f, 1.5f, Width - 3, Height - 3);
            using (GraphicsPath p = Ui.Round(r, r.Height))
            {
                using (var b = new SolidBrush(On ? Ui.Green : Color.FromArgb(0x3a, 0x40, 0x4e))) g.FillPath(b, p);
                if (Focused && ShowFocusCues) using (var q = new Pen(Ui.Fg, 1.5f)) g.DrawPath(q, p);
            }
            float d = r.Height - Ui.S(this, 5), x = On ? r.Right - d - Ui.S(this, 2.5) : r.X + Ui.S(this, 2.5);
            using (var b = new SolidBrush(Color.White)) g.FillEllipse(b, x, r.Y + (r.Height - d) / 2, d, d);
        }
    }

    /// <summary>Кнопка з заокругленими кутами; Accent — головна дія.</summary>
    sealed class Btn : Button
    {
        public Color Fill = Color.FromArgb(0x26, 0x2d, 0x3b), Over = Color.FromArgb(0x33, 0x3b, 0x4c); bool over;
        public bool Lit;
        public Btn()
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw | ControlStyles.SupportsTransparentBackColor, true);
            BackColor = Color.Transparent; ForeColor = Ui.Fg; Cursor = Cursors.Hand; FlatStyle = FlatStyle.Flat; FlatAppearance.BorderSize = 0;
        }
        protected override void OnMouseEnter(EventArgs e) { over = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { over = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.Clear(Parent == null ? Ui.Bg : Parent.BackColor);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            var r = new RectangleF(.5f, .5f, Width - 1.5f, Height - 1.5f);
            using (GraphicsPath p = Ui.Round(r, Ui.S(this, 14)))
            {
                using (var b = new SolidBrush(Lit ? Ui.Orange : over ? Over : Fill)) g.FillPath(b, p);
                if (Focused && ShowFocusCues) using (var q = new Pen(Ui.Fg, 1.5f)) g.DrawPath(q, p);
            }
            TextRenderer.DrawText(g, Text, Font, ClientRectangle, Lit ? Color.FromArgb(0x1a, 0x12, 0x04) : ForeColor, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix | TextFormatFlags.EndEllipsis);
        }
    }
}
