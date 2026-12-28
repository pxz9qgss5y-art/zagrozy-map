using System;
using System.Windows.Forms;
using Windows.Devices.Geolocation;

namespace Zagrozy
{
    /// <summary>
    /// Де цей комп'ютер — лише якщо людина сама це ввімкнула. Windows на комп'ютері без GPS часом помиляється на кілометри,
    /// тож місце береться, лише коли воно відоме з точністю до 1,5 км. Місце лишається в програмі, на сервер не йде.
    /// </summary>
    sealed class Locator
    {
        public const double MAX = 1500;
        const int WAIT = 60000;
        readonly Control ui;
        Geolocator g; DateTime since; int gen; double acc = -1;
        Timer t;
        public double[] Me { get; private set; }
        public bool Denied { get; private set; }
        public bool On { get; private set; }
        public Action Changed;
        public Locator(Control ui) { this.ui = ui; }

        public bool Waiting { get { return On && Me == null && !Denied && acc < 0 && (DateTime.UtcNow - since).TotalMilliseconds < WAIT; } }
        public string State
        {
            get
            {
                if (!On) return "за геолокацією Windows; точніше буде додати своє місце на карті";
                if (Denied) return "Windows не дає програмі місце: увімкніть «Розташування» в налаштуваннях Windows";
                if (Me != null) return "місце відоме з точністю до " + (acc < 1000 ? Math.Ceiling(acc / 10) * 10 + " м" : (acc / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("uk-UA")) + " км");
                if (acc >= 0) return "Windows знає місце лише приблизно (±" + (acc / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("uk-UA")) + " км), цього замало: додайте своє місце на карті";
                return Waiting ? "визначаю місце…" : "Windows не визначила місце: додайте своє місце на карті";
            }
        }

        public async void Set(bool on)
        {
            if (on == On) return;
            On = on; int my = ++gen; Me = null; acc = -1; Denied = false;
            if (t != null) { t.Dispose(); t = null; }
            if (g != null) { g.PositionChanged -= Pos; g.StatusChanged -= Stat; g = null; }
            if (!on) { Changed?.Invoke(); return; }
            since = DateTime.UtcNow;
            t = new Timer { Interval = WAIT + 1000 }; t.Tick += (s, e) => { t.Stop(); Changed?.Invoke(); }; t.Start();      // не визначилось за хвилину — рахуємо без нього
            Changed?.Invoke();
            try
            {
                GeolocationAccessStatus a = await Geolocator.RequestAccessAsync();
                if (my != gen) return;
                if (a != GeolocationAccessStatus.Allowed) { Denied = true; Log.Write("геолокація: Windows не дозволила (" + a + ")"); Changed?.Invoke(); return; }
                g = new Geolocator { DesiredAccuracyInMeters = 100, MovementThreshold = 50 };
                g.PositionChanged += Pos; g.StatusChanged += Stat;
                Geoposition p = await g.GetGeopositionAsync();
                if (my == gen) Take(p);
            }
            catch (Exception e) { Log.Write("геолокація: " + e.Message); if (my == gen) { if (e is UnauthorizedAccessException) Denied = true; Changed?.Invoke(); } }
        }

        void Pos(Geolocator s, PositionChangedEventArgs e) { Geoposition p = e.Position; Ui_(() => { if (s == g) Take(p); }); }
        void Stat(Geolocator s, StatusChangedEventArgs e)
        {
            PositionStatus st = e.Status;
            Ui_(() => { if (s != g) return; bool d = st == PositionStatus.Disabled; if (d != Denied) { Denied = d; if (d) { Me = null; acc = -1; } Changed?.Invoke(); } });
        }
        void Ui_(Action a) { try { ui.BeginInvoke(a); } catch (InvalidOperationException) { } }

        void Take(Geoposition p)
        {
            if (p == null || p.Coordinate == null) return;
            BasicGeoposition q = p.Coordinate.Point.Position;
            acc = p.Coordinate.Accuracy;
            Me = acc <= MAX ? new[] { q.Latitude, q.Longitude } : null;
            Changed?.Invoke();
        }
    }
}
