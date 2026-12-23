using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;

namespace PokeHop.Mobile;

public sealed class FtpException(string message) : IOException(message);

public sealed record FtpEntry(string Name, bool IsDirectory, long Size);

/// <summary>
/// The few FTP commands ftpd (3DS) needs: passive mode, binary. There is no way to delete, rename or
/// append: the app never changes what is already on the 3DS.
/// </summary>
public sealed partial class FtpClient : IDisposable
{
    private const int ReadTimeout = 20_000;
    private static readonly UTF8Encoding Utf8 = new(false);
    private readonly TcpClient control;
    private readonly StreamReader reader;
    private readonly IPAddress host;

    public FtpClient(IPEndPoint address, TimeSpan connectTimeout)
    {
        host = address.Address;
        control = Connect(address, connectTimeout);
        try
        {
            reader = new StreamReader(control.GetStream(), Utf8);
            Expect(ReadReply(), 220);
            var user = Command("USER anonymous");
            if (user.Code == 331)
                user = Command("PASS anonymous");
            Expect(user, 230);
            Expect(Command("TYPE I"), 200);
        }
        catch
        {
            control.Dispose();
            throw;
        }
    }

    private static TcpClient Connect(IPEndPoint address, TimeSpan timeout)
    {
        var client = new TcpClient(address.AddressFamily) { ReceiveTimeout = ReadTimeout, SendTimeout = ReadTimeout };
        try
        {
            if (!client.ConnectAsync(address).Wait(timeout))
                throw new FtpException("timed out");
            return client;
        }
        catch (Exception e)
        {
            client.Dispose();
            throw e is AggregateException { InnerException: { } inner } ? new FtpException(inner.Message) : e;
        }
    }

    public List<FtpEntry> List(string dir)
    {
        var lines = Utf8.GetString(Receive($"LIST {dir}")).Split('\n', StringSplitOptions.RemoveEmptyEntries);
        return lines.Select(Parse).OfType<FtpEntry>().Where(e => e.Name is not ("." or "..")).ToList();
    }

    /// <summary>A line like <c>drwxrwxrwx 1 3DS 3DS 0 Jan 01 00:00 name with spaces</c>.</summary>
    internal static FtpEntry? Parse(string line)
    {
        var m = UnixLine().Match(line.TrimEnd('\r'));
        if (!m.Success)
            return null;
        // ftpd sometimes returns full paths.
        var name = m.Groups[3].Value.TrimEnd('/');
        name = name[(name.LastIndexOf('/') + 1)..];
        return new FtpEntry(name, m.Groups[1].Value == "d", long.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture));
    }

    [GeneratedRegex(@"^([-d])\S{9,}\s+\d+\s+\S+\s+\S+\s+(\d+)\s+\S+\s+\d+\s+[\d:]+\s(.+)$")]
    private static partial Regex UnixLine();

    public byte[] Download(string path) => Receive($"RETR {path}");

    public void Upload(string path, byte[] bytes)
    {
        using (var data = OpenData($"STOR {path}"))
        {
            data.GetStream().Write(bytes);
            data.Client.Shutdown(SocketShutdown.Send);
        }
        Expect(ReadReply(), 226, 250);
    }

    /// <summary>Some versions of ftpd answer 250 instead of the standard 257.</summary>
    public void CreateDirectory(string path) => Expect(Command($"MKD {path}"), 257, 250);

    private byte[] Receive(string command)
    {
        using var buffer = new MemoryStream();
        using (var data = OpenData(command))
            data.GetStream().CopyTo(buffer);
        Expect(ReadReply(), 226, 250);
        return buffer.ToArray();
    }

    private TcpClient OpenData(string command)
    {
        var pasv = Command("PASV");
        Expect(pasv, 227);
        var m = Passive().Match(pasv.Text);
        if (!m.Success)
            throw new FtpException(pasv.Text);
        int port = int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture) << 8 | int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture);
        // Always the same machine, whatever address the answer gives.
        var data = Connect(new IPEndPoint(host, port), TimeSpan.FromSeconds(5));
        try
        {
            Expect(Command(command), 150, 125);
            return data;
        }
        catch
        {
            data.Dispose();
            throw;
        }
    }

    [GeneratedRegex(@"\d+,\d+,\d+,\d+,(\d+),(\d+)")]
    private static partial Regex Passive();

    private (int Code, string Text) Command(string line)
    {
        if (line.AsSpan().ContainsAny('\r', '\n'))
            throw new FtpException("Invalid name.");
        control.GetStream().Write(Utf8.GetBytes(line + "\r\n"));
        return ReadReply();
    }

    private (int Code, string Text) ReadReply()
    {
        while (true)
        {
            var line = reader.ReadLine() ?? throw new FtpException("The connection was closed.");
            // "226-…" lines come before the last one, "226 …".
            if (line.Length >= 3 && int.TryParse(line.AsSpan(0, 3), out int code) && (line.Length == 3 || line[3] == ' '))
                return (code, line);
        }
    }

    private static void Expect((int Code, string Text) reply, params ReadOnlySpan<int> codes)
    {
        if (!codes.Contains(reply.Code))
            throw new FtpException(reply.Text);
    }

    public void Dispose()
    {
        try
        {
            Command("QUIT");
        }
        catch (Exception e) when (e is IOException or SocketException or InvalidOperationException)
        {
            // Already closed.
        }
        control.Dispose();
    }
}
