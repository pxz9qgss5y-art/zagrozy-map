using System;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace Zagrozy
{
    static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            for (int i = 0; i + 1 < args.Length; i++)
                if (args[i] == "--server")
                {
                    Uri u;
                    if (Uri.TryCreate(args[i + 1], UriKind.Absolute, out u) && u.IsLoopback && u.Scheme == "http") { Sait.Base = new Uri(u.GetLeftPart(UriPartial.Authority) + "/"); Sait.Test = true; }
                    var l = new System.Collections.Generic.List<string>(args); l.RemoveRange(i, 2); args = l.ToArray();
                    break;
                }
            string name = "zagrozy-map-" + (Sait.Test ? "test-" : "") + Environment.UserName + "-" + System.Diagnostics.Process.GetCurrentProcess().SessionId;
            string cmd = args.Length == 0 ? "show" : args[0];
            bool first;
            if (cmd == "--quit" && !Sait.Test) Close(name.Replace("zagrozy-map-", "zagrozy-map-test-"));      // і копію, запущену для перевірки
            using (var m = new Mutex(true, "Local\\" + name, out first))
            {
                if (!first) { bool ok = Send(name, cmd); if (cmd == "--quit") Gone(m); return ok ? 0 : 1; }       // програма вже працює: передаємо їй наказ
                if (cmd == "--quit") return 0;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
                Application.ThreadException += (s, e) => Log.Write("помилка: " + e.Exception);                    // стеження не повинно падати через вікно
                AppDomain.CurrentDomain.UnhandledException += (s, e) => Log.Write("збій: " + e.ExceptionObject);
                var app = new App(args);
                new Thread(() => Listen(name, app)) { IsBackground = true, Name = "zagrozy-pipe" }.Start();
                Application.Run(app);
                GC.KeepAlive(m);
            }
            return 0;
        }

        static void Close(string name)
        {
            bool first;
            using (var m = new Mutex(true, "Local\\" + name, out first)) if (first) m.ReleaseMutex(); else { Send(name, "--quit"); Gone(m); }
        }
        static void Gone(Mutex m) { try { if (m.WaitOne(15000)) m.ReleaseMutex(); } catch (AbandonedMutexException) { } }

        static bool Send(string name, string cmd)
        {
            try
            {
                Native.AllowSetForegroundWindow(-1);                          // вікно карти має вийти наперед
                using (var c = new NamedPipeClientStream(".", name, PipeDirection.Out))
                {
                    c.Connect(5000);
                    byte[] b = Encoding.UTF8.GetBytes(cmd.Length > 600 ? "show" : cmd);
                    c.Write(b, 0, b.Length); c.Flush(); c.WaitForPipeDrain();
                }
                return true;
            }
            catch (Exception e) when (e is TimeoutException || e is IOException || e is UnauthorizedAccessException) { Log.Write("друга копія не достукалась до першої: " + e.Message); return false; }
        }

        static void Listen(string name, App app)
        {
            for (; ; )
            {
                try
                {
                    using (var s = new NamedPipeServerStream(name, PipeDirection.In, 1))
                    {
                        s.WaitForConnection();
                        var b = new byte[1024]; int n = 0, k;
                        while (n < b.Length && (k = s.Read(b, n, b.Length - n)) > 0) n += k;
                        string c = Encoding.UTF8.GetString(b, 0, n);
                        app.Run(c);
                    }
                }
                catch (IOException e) { Log.Write("наказ не дійшов: " + e.Message); Thread.Sleep(500); }
            }
        }
    }
}
