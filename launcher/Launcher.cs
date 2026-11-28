using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("Clear Study Launcher")]
[assembly: AssemblyDescription("Configure and start an existing compatible Typora installation")]
[assembly: AssemblyVersion("1.5.1.0")]

internal static class Program
{
    internal static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    internal static string Text(Dictionary<string, object> value, string key)
    {
        object result;
        return value != null && value.TryGetValue(key, out result) && result != null ? Convert.ToString(result) : "";
    }
    internal static bool Success(Dictionary<string, object> value)
    {
        object result;
        return value.TryGetValue("success", out result) && result is bool && (bool)result;
    }
    internal static string Encode(string action, string app, string data, string file)
    {
        var request = new Dictionary<string, object> {
            {"action", action}, {"typoraPath", app ?? ""}, {"dataPath", data ?? ""}, {"openFile", file ?? ""}
        };
        return Convert.ToBase64String(Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(request)));
    }
    internal static Dictionary<string, object> Run(string encoded)
    {
        string bridge = Path.Combine(Root, "scripts", "Launcher.ps1");
        if (!File.Exists(bridge) || !File.Exists(Path.Combine(Root, "VERSION")))
            throw new InvalidOperationException("请完整解压下载的 ZIP，再运行其中的启动器；不要只复制 EXE。");
        var start = new ProcessStartInfo {
            FileName = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe"),
            Arguments = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File \"" + bridge + "\" -RequestBase64 " + encoded,
            WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
        };
        using (var process = Process.Start(start)) {
            var output = process.StandardOutput.ReadToEndAsync();
            var errors = process.StandardError.ReadToEndAsync();
            process.WaitForExit(); Task.WaitAll(output, errors);
            string[] lines = output.Result.Split(new[] {'\r','\n'}, StringSplitOptions.RemoveEmptyEntries);
            for (int i = lines.Length - 1; i >= 0; i--) {
                if (lines[i].TrimStart().StartsWith("{"))
                    return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(lines[i]);
            }
            throw new InvalidOperationException("配置程序没有正常完成。" + (errors.Result.Length > 0 ? "\r\n" + errors.Result.Substring(0, Math.Min(450, errors.Result.Length)) : ""));
        }
    }
    [STAThread]
    private static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if (args.Length == 2 && args[0] == "--elevated-action") {
            try {
                var input = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(Convert.FromBase64String(args[1])));
                string action = Text(input,"action") == "Restore" ? "Restore" : "Install";
                var result = Run(Encode(action, Text(input,"typoraPath"), Text(input,"dataPath"), ""));
                if (Success(result) && Text(result,"state") == (action == "Restore" ? "Restored" : "Installed")) return 0;
                MessageBox.Show(Text(result,"message").Length > 0 ? Text(result,"message") : "请先保存文档并关闭 Typora，再重新配置。", "清简配置", MessageBoxButtons.OK, MessageBoxIcon.Information);
            } catch (Exception error) { MessageBox.Show(error.Message, "清简配置", MessageBoxButtons.OK, MessageBoxIcon.Error); }
            return 1;
        }
        bool preview = false; string app = "", data = "", file = "";
        for (int i = 0; i < args.Length; i++) {
            if (args[i] == "--preview") preview = true;
            else if (args[i] == "--typora-path" && i + 1 < args.Length) app = args[++i];
            else if (args[i] == "--data-path" && i + 1 < args.Length) data = args[++i];
            else if (File.Exists(args[i])) file = Path.GetFullPath(args[i]);
        }
        if (data.Length == 0) data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Typora");
        Application.Run(new LauncherForm(app, data, file, !preview));
        return 0;
    }
}

internal sealed class LauncherForm : Form
{
    private readonly Label state = new Label(), detail = new Label();
    private readonly TextBox path = new TextBox();
    private readonly Button browse = new Button(), primary = new Button(), restore = new Button();
    private readonly LinkLabel documentation = new LinkLabel();
    private string appPath, dataPath, openFile, lastState = "", pendingAction = "Start";
    private bool busy, canStart;
    private readonly bool automatic;
    private readonly Color ink = Color.FromArgb(37, 58, 85), blue = Color.FromArgb(50, 103, 171);

    internal LauncherForm(string app, string data, string file, bool auto)
    {
        appPath = app; dataPath = data; openFile = file; automatic = auto;
        Text = "清简 · Typora 启动器";
        Font = new Font("Microsoft YaHei UI", 10F);
        BackColor = Color.FromArgb(245, 247, 251);
        ForeColor = ink; ClientSize = new Size(760, 438); MinimumSize = new Size(660, 445);
        StartPosition = FormStartPosition.CenterScreen; AutoScaleMode = AutoScaleMode.Dpi;
        var grid = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(26), ColumnCount = 1, RowCount = 6 };
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 47));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 45));
        grid.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 34));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));
        Controls.Add(grid);
        grid.Controls.Add(new Label {Text="清简 · Typora", Font=new Font(Font.FontFamily,21F,FontStyle.Bold), Dock=DockStyle.Fill, AutoSize=false},0,0);
        grid.Controls.Add(new Label {Text="自动配置我们的界面与编辑功能，随后启动 Typora。", Dock=DockStyle.Fill, ForeColor=Color.FromArgb(100,116,139)},0,1);
        var card = new TableLayoutPanel {Dock=DockStyle.Fill, BackColor=Color.White, Padding=new Padding(18), ColumnCount=1, RowCount=2, Margin=new Padding(0,0,0,17)};
        card.RowStyles.Add(new RowStyle(SizeType.Absolute,35)); card.RowStyles.Add(new RowStyle(SizeType.Percent,100));
        state.Text="正在查找 Typora…";state.Font=new Font(Font.FontFamily,14F,FontStyle.Bold);state.Dock=DockStyle.Fill;
        detail.Dock=DockStyle.Fill;detail.AutoEllipsis=true;detail.ForeColor=Color.FromArgb(100,116,139);
        card.Controls.Add(state,0,0);card.Controls.Add(detail,0,1);grid.Controls.Add(card,0,2);
        var location = new TableLayoutPanel {Dock=DockStyle.Fill,ColumnCount=2,RowCount=1,Margin=Padding.Empty};
        location.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));location.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute,145));
        path.ReadOnly=true;path.Dock=DockStyle.Fill;path.Margin=new Padding(0,5,10,0);path.BackColor=Color.White;
        browse.Text="选择程序…";browse.Dock=DockStyle.Fill;browse.Margin=new Padding(0,0,0,8);
        browse.Click += async delegate { using(var picker=new OpenFileDialog {Title="选择已安装的 Typora.exe",Filter="Typora 程序|Typora.exe",CheckFileExists=true}) {
            if(picker.ShowDialog(this)==DialogResult.OK) {appPath=picker.FileName;await Detect(true);}
        }};
        location.Controls.Add(path,0,0);location.Controls.Add(browse,1,0);grid.Controls.Add(location,0,3);
        documentation.Text="兼容版本与原程序下载说明";documentation.AutoSize=true;documentation.LinkColor=blue;
        documentation.LinkClicked += delegate { OpenDocumentation(); };grid.Controls.Add(documentation,0,4);
        var buttons=new TableLayoutPanel {Dock=DockStyle.Fill,ColumnCount=3,RowCount=1,Margin=Padding.Empty};
        buttons.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute,135));buttons.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));buttons.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute,185));
        restore.Text="恢复原配置";restore.Dock=DockStyle.Fill;restore.Margin=new Padding(0,3,0,3);
        restore.Click += async delegate {await Act("Restore");};
        primary.Text="正在检测…";primary.Dock=DockStyle.Fill;primary.Margin=new Padding(0,3,0,3);primary.BackColor=blue;primary.ForeColor=Color.White;
        primary.FlatStyle=FlatStyle.Flat;primary.FlatAppearance.BorderSize=0;
        primary.Click += async delegate {if(lastState=="AccessDenied")await Elevate();else if(canStart)await Act("Start");else await Detect(true);};
        buttons.Controls.Add(restore,0,0);buttons.Controls.Add(primary,2,0);grid.Controls.Add(buttons,0,5);
        Shown += async delegate {await Detect(automatic);};
    }
    private void SetBusy(bool value, string text)
    {
        busy=value;browse.Enabled=!value;primary.Enabled=!value;restore.Enabled=!value;
        if(value) {state.Text=text;detail.Text="请稍候，配置完成后会打开 Typora。";}
    }
    private async Task<Dictionary<string,object>> Call(string action)
    {
        return await Task.Run(()=>Program.Run(Program.Encode(action,appPath,dataPath,openFile)));
    }
    private async Task Detect(bool startWhenReady)
    {
        if(busy)return;SetBusy(true,"正在查找 Typora…");
        try {var result=await Call("Inspect");SetBusy(false,"");ShowResult(result);
            if(startWhenReady&&canStart)await Act("Start");
        }catch(Exception error){SetBusy(false,"");ShowError(error.Message);}
    }
    private async Task Act(string action)
    {
        if(busy)return;pendingAction=action;SetBusy(true,action=="Restore"?"正在恢复原配置…":"正在配置并启动…");
        try {var result=await Call(action);SetBusy(false,"");ShowResult(result);
            if(Program.Success(result)&&Program.Text(result,"state")=="Started")Close();
        }catch(Exception error){SetBusy(false,"");ShowError(error.Message);}
    }
    private void ShowResult(Dictionary<string,object> result)
    {
        lastState=Program.Text(result,"state");canStart=lastState=="Ready"||lastState=="Installed";
        string app=Program.Text(result,"typoraPath");if(app.Length>0){appPath=app;path.Text=app;}
        string data=Program.Text(result,"dataPath");if(data.Length>0)dataPath=data;
        object restorable,running;bool appRunning=result.TryGetValue("running",out running)&&running is bool&&(bool)running;
        restore.Enabled=!appRunning&&result.TryGetValue("canRestore",out restorable)&&restorable is bool&&(bool)restorable;
        primary.Text=canStart?(lastState=="Installed"?"启动 Typora":"配置并启动"):"重新检测";
        switch(lastState) {
            case "Ready":state.Text="可以配置 · Typora "+Program.Text(result,"appVersion");detail.Text="将先备份当前入口和相关设置，再应用清简主题与编辑增强。";break;
            case "Installed":state.Text="已配置完成";detail.Text="清简 "+Program.Text(result,"packageVersion")+" 已就绪。点击启动即可使用。";break;
            case "NotFound":state.Text="请选择已安装的 Typora";detail.Text="点击下面的“选择程序”，选中 Typora.exe。启动器需要兼容的 Typora，原程序下载信息见下方说明。";break;
            case "Unsupported":state.Text="这个版本尚未适配";detail.Text="当前资源版本："+(Program.Text(result,"appVersion").Length>0?Program.Text(result,"appVersion"):"无法识别")+"。本包已验证 Typora 0.9.96；可以重新选择兼容程序。";break;
            case "CloseTypora":state.Text="请先保存并关闭 Typora";detail.Text="配置需要更新正在使用的文件。关闭所有 Typora 窗口后点击“重新检测”，不会强制关闭文档。";break;
            case "AccessDenied":state.Text="需要安装目录的写入权限";detail.Text=pendingAction=="Restore"?"点击“授权恢复原配置”，Windows 会请求恢复权限。":"点击“授权配置并启动”，Windows 会请求安装权限；完成后由当前用户启动 Typora。";primary.Text=pendingAction=="Restore"?"授权恢复原配置":"授权配置并启动";restore.Enabled=false;break;
            case "Restored":state.Text="已恢复原配置";detail.Text="原入口、主题和显示设置已恢复，文档内容与已经保存的样式保持原样。";primary.Text="重新检测";restore.Enabled=false;break;
            case "UnsupportedProfile":state.Text="这个配置文件格式尚未支持";detail.Text="没有应用更改。请查看兼容说明，或选择已验证版本的 Typora。";break;
            default:ShowError(Program.Text(result,"message"));break;
        }
    }
    private void ShowError(string message)
    {
        lastState="Error";canStart=false;state.Text="暂时未能完成配置";
        detail.Text=message.Length>0?message:"请检查所选 Typora 和解压目录，然后重新检测。";primary.Text="重新检测";
    }
    private async Task Elevate()
    {
        SetBusy(true,"等待安装权限…");
        try {
            var start=new ProcessStartInfo {FileName=Application.ExecutablePath,
                Arguments="--elevated-action "+Program.Encode(pendingAction=="Restore"?"Restore":"Install",appPath,dataPath,""),UseShellExecute=true,Verb="runas",WorkingDirectory=Program.Root};
            int exit=await Task.Run(()=>{using(var process=Process.Start(start)){process.WaitForExit();return process.ExitCode;}});
            SetBusy(false,"");if(exit==0) {
                if(pendingAction=="Restore") {var info=await Call("Inspect");info["state"]="Restored";ShowResult(info);}
                else await Detect(true);
            } else ShowError("配置未完成。请检查提示信息后重试。");
        }catch(System.ComponentModel.Win32Exception error){SetBusy(false,"");ShowError(error.NativeErrorCode==1223?"已取消权限请求，当前配置保持原样。":error.Message);}
        catch(Exception error){SetBusy(false,"");ShowError(error.Message);}
    }
    private void OpenDocumentation()
    {
        try{Process.Start(new ProcessStartInfo("https://github.com/XVI99/typora-clear-study/blob/main/docs/DOWNLOADS.md"){UseShellExecute=true});}
        catch(Exception error){MessageBox.Show(error.Message,"打开说明",MessageBoxButtons.OK,MessageBoxIcon.Information);}
    }
}
