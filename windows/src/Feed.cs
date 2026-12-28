using System;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;

namespace Zagrozy
{
    /// <summary>
    /// Тримає з'єднання з /api/stream. Назва програми на початку User-Agent каже серверу слати лише короткий вигляд цілей і лише коли він змінився
    /// (potik.js → app()), тож програма, відкрита весь день, забирає близько пів мегабайта.
    /// </summary>
    sealed class Feed
    {
        public Action<string> OnEvents;      // текст JSON; викликається з потоку мережі
        public Action<bool> OnLink;
        volatile bool run;
        volatile HttpWebRequest req;
        Thread th;
        readonly AutoResetEvent wake = new AutoResetEvent(false);

        public void Start()
        {
            if (th != null) return;
            run = true;
            th = new Thread(Loop) { IsBackground = true, Name = "zagrozy-stream" };
            th.Start();
        }

        public void Stop()
        {
            run = false; th = null;
            Kick();
        }

        /// <summary>З'єднатись заново просто зараз: комп'ютер прокинувся або з'явився інтернет.</summary>
        public void Kick()
        {
            HttpWebRequest r = req;
            if (r != null) ThreadPool.QueueUserWorkItem(_ => { try { r.Abort(); } catch (Exception) { } });
            wake.Set();
        }

        void Loop()
        {
            Thread me = Thread.CurrentThread;
            int back = 2000;
            while (run && th == me)
            {
                try
                {
                    var r = (HttpWebRequest)WebRequest.Create(new Uri(Sait.Base, "api/stream"));
                    r.Accept = "text/event-stream";
                    r.UserAgent = "ZagrozyApp/1 Windows/" + Sait.Version;
                    r.Timeout = 30000;
                    r.ReadWriteTimeout = 75000;                       // сервер озивається кожні 40 с
                    r.KeepAlive = false;
                    r.AllowAutoRedirect = false;
                    r.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.BypassCache);
                    req = r;
                    using (var res = (HttpWebResponse)r.GetResponse())
                    {
                        if (res.StatusCode != HttpStatusCode.OK || (res.ContentType ?? "").IndexOf("event-stream", StringComparison.OrdinalIgnoreCase) < 0) throw new IOException("HTTP " + (int)res.StatusCode + " " + res.ContentType);
                        using (var sr = new StreamReader(res.GetResponseStream(), new UTF8Encoding(false), false, 65536))
                        {
                            Log.Write("зв'язок є");
                            OnLink?.Invoke(true);
                            back = 2000;
                            Read(sr, me);
                        }
                    }
                    if (run && th == me) Log.Write("сервер закрив з'єднання");
                }
                catch (Exception e) when (!(e is ThreadAbortException))
                {
                    if (run && th == me) Log.Write("немає зв'язку: " + e.Message);
                }
                finally { req = null; }
                if (!run || th != me) break;
                OnLink?.Invoke(false);
                if (wake.WaitOne(back)) back = 2000; else back = Math.Min(back * 2, 60000);
            }
        }

        void Read(StreamReader sr, Thread me)
        {
            string ev = null, line;
            var data = new StringBuilder();
            while (run && th == me && (line = sr.ReadLine()) != null)
            {
                if (line.Length == 0)
                {
                    if (ev == "events" && data.Length > 0) OnEvents?.Invoke(data.ToString());
                    ev = null; data.Length = 0;
                }
                else if (line.StartsWith("event:", StringComparison.Ordinal)) ev = line.Substring(6).Trim();
                else if (line.StartsWith("data:", StringComparison.Ordinal))
                {
                    if (data.Length > 0) data.Append('\n');
                    data.Append(line, 5, line.Length - 5);
                    if (data.Length > 8000000) throw new IOException("завеликий перелік");
                }
            }
        }
    }
}
