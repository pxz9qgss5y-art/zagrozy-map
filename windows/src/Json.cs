using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Zagrozy
{
    /// <summary>Невеликий розбір JSON: об'єкт — словник, список — List, число — double. Без зайвих бібліотек.</summary>
    public static class Json
    {
        public static object Parse(string s)
        {
            int i = 0;
            object v = Value(s, ref i, 0);
            Ws(s, ref i);
            if (i != s.Length) throw new FormatException("JSON: зайве після кінця");
            return v;
        }

        static void Ws(string s, ref int i) { while (i < s.Length && (s[i] == ' ' || s[i] == '\t' || s[i] == '\n' || s[i] == '\r')) i++; }

        static object Value(string s, ref int i, int deep)
        {
            if (deep > 60) throw new FormatException("JSON: завелика вкладеність");
            Ws(s, ref i);
            if (i >= s.Length) throw new FormatException("JSON: несподіваний кінець");
            char c = s[i];
            if (c == '{')
            {
                var d = new Dictionary<string, object>();
                i++; Ws(s, ref i);
                if (i < s.Length && s[i] == '}') { i++; return d; }
                for (; ; )
                {
                    Ws(s, ref i);
                    string k = Str(s, ref i);
                    Ws(s, ref i); Need(s, ref i, ':');
                    d[k] = Value(s, ref i, deep + 1);
                    Ws(s, ref i);
                    if (i < s.Length && s[i] == ',') { i++; continue; }
                    Need(s, ref i, '}');
                    return d;
                }
            }
            if (c == '[')
            {
                var l = new List<object>();
                i++; Ws(s, ref i);
                if (i < s.Length && s[i] == ']') { i++; return l; }
                for (; ; )
                {
                    l.Add(Value(s, ref i, deep + 1));
                    Ws(s, ref i);
                    if (i < s.Length && s[i] == ',') { i++; continue; }
                    Need(s, ref i, ']');
                    return l;
                }
            }
            if (c == '"') return Str(s, ref i);
            if (Word(s, ref i, "true")) return true;
            if (Word(s, ref i, "false")) return false;
            if (Word(s, ref i, "null")) return null;
            int a = i;
            while (i < s.Length && (char.IsDigit(s[i]) || "+-.eE".IndexOf(s[i]) >= 0)) i++;
            double x;
            if (i == a || !double.TryParse(s.Substring(a, i - a), NumberStyles.Float, CultureInfo.InvariantCulture, out x)) throw new FormatException("JSON: не число");
            return x;
        }

        static bool Word(string s, ref int i, string w)
        {
            if (string.CompareOrdinal(s, i, w, 0, w.Length) != 0) return false;
            i += w.Length;
            return true;
        }

        static void Need(string s, ref int i, char c)
        {
            if (i >= s.Length || s[i] != c) throw new FormatException("JSON: очікував " + c);
            i++;
        }

        static string Str(string s, ref int i)
        {
            Need(s, ref i, '"');
            var b = new StringBuilder();
            while (i < s.Length)
            {
                char c = s[i++];
                if (c == '"') return b.ToString();
                if (c != '\\') { b.Append(c); continue; }
                if (i >= s.Length) break;
                c = s[i++];
                switch (c)
                {
                    case 'n': b.Append('\n'); break;
                    case 't': b.Append('\t'); break;
                    case 'r': b.Append('\r'); break;
                    case 'b': b.Append('\b'); break;
                    case 'f': b.Append('\f'); break;
                    case 'u':
                        if (i + 4 > s.Length) throw new FormatException("JSON: \\u");
                        b.Append((char)int.Parse(s.Substring(i, 4), NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture));
                        i += 4;
                        break;
                    default: b.Append(c); break;
                }
            }
            throw new FormatException("JSON: незакритий рядок");
        }

        public static string Quote(string s)
        {
            var b = new StringBuilder("\"");
            foreach (char c in s ?? "")
            {
                if (c == '"' || c == '\\') b.Append('\\').Append(c);
                else if (c < 32 || c == '<' || c == '>' || c == '&' || c == '\u2028' || c == '\u2029') b.Append("\\u").Append(((int)c).ToString("x4"));
                else b.Append(c);
            }
            return b.Append('"').ToString();
        }

        public static object Get(object o, string k)
        {
            object v;
            return o is Dictionary<string, object> d && d.TryGetValue(k, out v) ? v : null;
        }
        public static string Text(object o, string k, string def = "")
        {
            object v = Get(o, k);
            return v == null ? def : v is string s ? s : v is double x ? x.ToString("R", CultureInfo.InvariantCulture) : v is bool b ? (b ? "true" : "false") : def;
        }
        public static double Num(object o, string k, double def)
        {
            object v = Get(o, k);
            double x;
            if (v is double y) return y;
            return v is string s && double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out x) ? x : def;
        }
        public static bool Bool(object o, string k, bool def) { return Get(o, k) is bool b ? b : def; }
    }
}
