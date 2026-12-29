using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;
using System.Windows.Forms;

namespace Zagrozy
{
    /// <summary>Рядок налаштувань: назва, пояснення під нею і перемикач чи кнопка праворуч.</summary>
    sealed class Row : Control
    {
        readonly Font a = Ui.F(10.5), b = Ui.F(9);
        string hint; public readonly Control Side; readonly Control under;
        public string Hint { get { return hint; } set { if (hint == value) return; hint = value; Invalidate(); Changed?.Invoke(); } }
        public Action Changed; public bool Last;
        public Row(string title, string hint, Control side, Control under = null)
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
            Text = title; this.hint = hint; Side = side; this.under = under; BackColor = Ui.Card;
            if (side != null) { Controls.Add(side); side.AccessibleName = title; }
            if (under != null) Controls.Add(under);
            if (side is Switch) Click += (s, e) => { var m = (MouseEventArgs)e; if (m.Button == MouseButtons.Left) { InvokeOnClick(side, EventArgs.Empty); } };
        }
        const TextFormatFlags W = TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix | TextFormatFlags.Left | TextFormatFlags.Top;
        int TextW { get { return Width - Ui.S(this, 32) - (Side == null ? 0 : Side.Width + Ui.S(this, 14)); } }
        public int Fit(int width)
        {
            Width = width;
            if (Side is Switch) Side.Size = new Size(Ui.S(this, 46), Ui.S(this, 26)); else if (Side != null) Side.Size = new Size(Math.Max(Ui.S(this, 96), TextRenderer.MeasureText(Side.Text, Side.Font).Width + Ui.S(this, 26)), Ui.S(this, 32));
            int h = Ui.S(this, 10) + TextRenderer.MeasureText(Text, a, new Size(TextW, 9999), W).Height;
            if (!string.IsNullOrEmpty(hint)) h += Ui.S(this, 1) + TextRenderer.MeasureText(hint, b, new Size(TextW, 9999), W).Height;
            if (Side != null) h = Math.Max(h, Side.Height + Ui.S(this, 10));
            if (under != null) { under.SetBounds(Ui.S(this, 16), h + Ui.S(this, 8), width - Ui.S(this, 32), Ui.S(this, 34)); h = under.Bottom; }
            h += Ui.S(this, 10);
            if (Side != null) Side.Location = new Point(width - Ui.S(this, 16) - Side.Width, under == null ? (h - Side.Height) / 2 : Ui.S(this, 10));
            Height = h;
            return h;
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            int x = Ui.S(this, 16), y = Ui.S(this, 10), w = TextW;
            int h1 = TextRenderer.MeasureText(Text, a, new Size(w, 9999), W).Height;
            TextRenderer.DrawText(e.Graphics, Text, a, new Rectangle(x, y, w, h1), Ui.Fg, W);
            if (!string.IsNullOrEmpty(hint)) TextRenderer.DrawText(e.Graphics, hint, b, new Rectangle(x, y + h1 + Ui.S(this, 1), w, 9999), Ui.Dim, W);
            if (!Last) using (var p = new Pen(Ui.Line)) e.Graphics.DrawLine(p, x, Height - 1, Width, Height - 1);
        }
    }

    /// <summary>Кнопки в ряд: одна з кількох увімкнена.</summary>
    sealed class Segments : Control
    {
        readonly Btn[] b; public event Action<int> Picked; int[] v;
        public Segments(int[] values, Func<int, string> name)
        {
            v = values; BackColor = Ui.Card;
            b = values.Select(x => new Btn { Text = name(x), Font = Ui.F(9.5) }).ToArray();
            for (int i = 0; i < b.Length; i++) { int k = i; b[i].Click += (s, e) => { Value = v[k]; Picked?.Invoke(v[k]); }; Controls.Add(b[i]); }
        }
        public int Value { set { for (int i = 0; i < b.Length; i++) { b[i].Lit = v[i] == value; b[i].Invalidate(); } } }
        protected override void OnResize(EventArgs e)
        {
            int g = Ui.S(this, 6), w = (Width - g * (b.Length - 1)) / b.Length;
            for (int i = 0; i < b.Length; i++) b[i].SetBounds(i * (w + g), 0, w, Height);
            base.OnResize(e);
        }
    }

    sealed class SettingsForm : Form
    {
        readonly App app; readonly Prefs p;
        readonly Panel body = new Panel { AutoScroll = true, Dock = DockStyle.Fill, BackColor = Ui.Bg };
        readonly List<Control> stack = new List<Control>();
        readonly Switch on = new Switch(), all = new Switch(), loud = new Switch(), geo = new Switch(), auto = new Switch();
        readonly Segments radius = new Segments(Prefs.Radii, x => x + " км");
        readonly Row rState, rGeo, rPlaces, rQuiet, rHrom, rAll;
        readonly Btn allow = new Btn { Text = "Налаштування Windows" };
        bool laying;

        public SettingsForm(App app, Prefs p)
        {
            this.app = app; this.p = p;
            Text = "Налаштування: Карта загроз"; Icon = Ui.AppIcon(32); BackColor = Ui.Bg; FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; MinimizeBox = false; AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.CenterScreen; KeyPreview = true;
            KeyDown += (s, e) => { if (e.KeyCode == Keys.Escape) Close(); };
            Controls.Add(body);

            var test = new Btn { Text = "Перевірити", Font = Ui.F(9.5) }; test.Click += (s, e) => app.TestAlert();
            var map = new Btn { Text = "На карту", Font = Ui.F(9.5) }; map.Click += (s, e) => { Close(); app.ShowMap(null); };
            var reload = new Btn { Text = "Оновити", Font = Ui.F(9.5) }; reload.Click += (s, e) => app.ReloadMap();
            allow.Font = Ui.F(9.5); allow.Click += (s, e) => { try { Process.Start(new ProcessStartInfo("ms-settings:privacy-location") { UseShellExecute = true }); } catch (Exception x) { Log.Write("налаштування Windows: " + x.Message); } };

            rState = new Row("Стан", "", null);
            rPlaces = new Row("Мої місця", "", map);
            rQuiet = new Row("Тихі години", "", null);
            var pick = new Btn { Text = "Вибрати", Font = Ui.F(9.5) }; pick.Click += (s, e) => { Close(); app.ShowHroms(); };
            rHrom = new Row("Громади", "", pick);
            rGeo = new Row("Біля цього комп'ютера", "", geo, radius);

            Head("Сповіщення");
            Card(rState,
                new Row("Сповіщати про загрози", "навіть коли вікно карти закрите: значок лишається біля годинника", on),
                rAll = new Row("Про всі загрози на Нікопольщині", "", all),
                new Row("Гучний сигнал, коли загроза дуже близько", "до 2 км: червоне вікно поверх усіх програм і сирена", loud),
                rHrom, rPlaces, rQuiet, rGeo,
                new Row("Перевірка", "покаже звичайне сповіщення й червоне вікно зі звуком", test));
            Head("Програма");
            Card(new Row("Запускати разом із Windows", "без вікна, одразу біля годинника", auto),
                new Row("Перезавантажити карту", "якщо сторінка зависла", reload));
            var ver = new Label { Text = "Версія " + Sait.Version + ". Карта оновлюється сама, бо це та сама сторінка, що й на сайті.\nПоказує лише те, що написали канали: зважайте на сирену й офіційні сповіщення.", ForeColor = Ui.Dim, BackColor = Ui.Bg, Font = Ui.F(9), Tag = "note" };
            body.Controls.Add(ver); stack.Add(ver);

            on.Toggled += (s, e) => app.Change(() => p.On = on.On);
            all.Toggled += (s, e) => app.Change(() => p.All = all.On);
            loud.Toggled += (s, e) => app.Change(() => p.Loud = loud.On);
            geo.Toggled += (s, e) => app.Change(() => p.Geo = geo.On);
            radius.Picked += v => app.Change(() => p.Radius = v);
            auto.Toggled += (s, e) => { try { Prefs.AutoStart = auto.On; Log.Write("запуск разом із Windows: " + (auto.On ? "так" : "ні")); } catch (Exception x) { Log.Write("запуск разом із Windows не змінився: " + x.Message); } auto.On = Prefs.AutoStart; };
            foreach (Row r in stack.OfType<Row>()) r.Changed = () => { if (IsHandleCreated) Lay(); };
            RefreshState();
        }

        void Head(string s) { var l = new Label { Text = s, ForeColor = Ui.Dim, BackColor = Ui.Bg, Font = Ui.F(9.5, true), Tag = "head" }; body.Controls.Add(l); stack.Add(l); }
        void Card(params Row[] rows) { rows[rows.Length - 1].Last = true; foreach (Row r in rows) { body.Controls.Add(r); stack.Add(r); } }

        public void RefreshState()
        {
            on.On = p.On; all.On = p.All; loud.On = p.Loud; geo.On = p.Geo; auto.On = Prefs.AutoStart; radius.Value = p.Radius;
            rState.Hint = app.StatusLine();
            List<Place> pl = p.Places;
            rPlaces.Hint = pl.Count == 0 ? "ще немає. Натисніть на карті правою кнопкою й оберіть «＋ Моє місце»" : string.Join(" · ", pl.Select(x => x.Name + ", " + x.Km.ToString("0.#", System.Globalization.CultureInfo.GetCultureInfo("uk-UA")) + " км")) + ". Радіус міняється на карті: «Ще», «Мої місця»";
            rHrom.Hint = p.Hroms.Count == 0 ? "не вибрано. Виберіть свою, і програма сповіщатиме про загрози в ній" : string.Join(", ", p.Hroms) + ". Про загрози в інших мовчить, біля ваших місць попередить завжди";
            all.Enabled = p.Hroms.Count == 0; if (!all.Enabled) all.On = false;
            rAll.Hint = all.Enabled ? "інакше лише біля ваших місць; поки місць немає, сповіщає про всі" : "зараз діє вибір громад, він нижче";
            rQuiet.Hint = p.Quiet ? "з " + p.QuietFrom + ":00 до " + p.QuietTo + ":00 лише «дуже близько» до ваших місць. Вимкнути можна на карті: «Ще», «Сповіщення»" : "";
            rGeo.Hint = app.LocState;
            bool d = app.LocDenied; if (d != body.Controls.Contains(allow)) { if (d) { body.Controls.Add(allow); } else body.Controls.Remove(allow); if (IsHandleCreated) Lay(); }
        }

        void Lay()
        {
            if (laying) return; laying = true;
            try
            {
                body.SuspendLayout(); body.AutoScrollPosition = Point.Empty;
                int s(double v) => Ui.S(this, v);
                int w = s(520), pad = s(18), y = s(6);
                foreach (Control c in stack)
                {
                    if (c is Row r)
                    {
                        r.Visible = r != rQuiet || p.Quiet; if (!r.Visible) continue;
                        r.Location = new Point(pad, y); y += r.Fit(w);
                        if (r == rGeo && body.Controls.Contains(allow)) { allow.SetBounds(pad + s(16), y, s(200), s(32)); allow.BringToFront(); y += s(44); }
                        if (r.Last) y += s(4);
                    }
                    else if ((string)c.Tag == "head") { c.SetBounds(pad + s(2), y + s(10), w, s(24)); y += s(38); }
                    else { c.SetBounds(pad + s(2), y + s(8), w, s(64)); y += s(76); }
                }
                int max = Screen.FromControl(this).WorkingArea.Height - s(60), h = Math.Min(y, max);
                ClientSize = new Size(w + 2 * pad + (h < y ? SystemInformation.VerticalScrollBarWidth : 0), h);
                body.AutoScrollMinSize = new Size(0, y);
                body.ResumeLayout(true);
            }
            finally { laying = false; }
        }
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Native.DarkTitle(this); Native.SetWindowTheme(body.Handle, "DarkMode_Explorer", null); }
        protected override void OnLoad(EventArgs e) { base.OnLoad(e); Lay(); CenterToScreen(); }
        protected override void OnDpiChanged(DpiChangedEventArgs e) { base.OnDpiChanged(e); BeginInvoke((Action)Lay); }
    }

    /// <summary>Перший запуск: що програма робить і як сповіщати лише про своє місце.</summary>
    sealed class IntroForm : Form
    {
        public bool WantSettings;
        public IntroForm()
        {
            Text = "Карта загроз"; Icon = Ui.AppIcon(32); BackColor = Ui.Card; ForeColor = Ui.Fg; FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; MinimizeBox = false; ShowInTaskbar = false; AutoScaleMode = AutoScaleMode.None; StartPosition = FormStartPosition.CenterParent;
            var t = new Label { Text = "Сповіщення про загрози", Font = Ui.F(14, true), ForeColor = Ui.Fg };
            var m = new Label
            {
                Font = Ui.F(10.5), ForeColor = Ui.Fg,
                Text = "Програма стежить за загрозами, навіть коли вікно карти закрите: її значок лишається біля годинника.\n\n"
                + "Щоб сповіщало лише поруч, додайте своє місце: натисніть на карті правою кнопкою й оберіть «＋ Моє місце». Поки місць немає, програма сповіщає про всю Нікопольщину.\n\n"
                + "Коли загроза ближче ніж за 2 км від вашого місця, поверх усіх програм з'явиться червоне вікно й пролунає сирена.\n\n"
                + "Програма показує лише те, що написали канали. Зважайте на сирену й офіційні сповіщення."
            };
            var ok = new Btn { Text = "Зрозуміло", Lit = true, Font = Ui.F(10.5, true), DialogResult = DialogResult.OK };
            var set = new Btn { Text = "Налаштування", Font = Ui.F(10.5), Fill = Ui.Line, DialogResult = DialogResult.OK }; set.Click += (s, e) => WantSettings = true;
            Controls.AddRange(new Control[] { t, m, ok, set }); AcceptButton = ok; CancelButton = ok;
            Load += (o, e) =>
            {
                int s(double v) => Ui.S(this, v);
                int w = s(470), h = TextRenderer.MeasureText(m.Text, m.Font, new Size(w, 9999), TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix).Height + s(14);
                t.SetBounds(s(24), s(20), w, s(34)); m.SetBounds(s(24), s(62), w, h);
                ok.SetBounds(s(24), s(62) + h + s(12), s(140), s(40)); set.SetBounds(s(24) + s(150), ok.Top, s(150), s(40));
                ClientSize = new Size(w + s(48), ok.Bottom + s(22));
                if (Owner != null) Location = new Point(Owner.Left + (Owner.Width - Width) / 2, Owner.Top + (Owner.Height - Height) / 2); else CenterToScreen();
            };
        }
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Native.DarkTitle(this); }
    }
}
