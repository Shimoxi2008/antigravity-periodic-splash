Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
ps1Path = fso.BuildPath(scriptDir, "launch-antigravity.ps1")

extraArgs = ""
If WScript.Arguments.Count > 0 Then
  Dim i, rawArg, lowerArg
  For i = 0 To WScript.Arguments.Count - 1
    rawArg = Trim(WScript.Arguments(i))
    lowerArg = LCase(rawArg)
    ' Allowlist only safe boolean launcher switches (prevents argument/quote injection)
    If lowerArg = "-splashonly" Or lowerArg = "-sound" Or lowerArg = "-truefullscreen" Or lowerArg = "-dryrun" Then
      extraArgs = extraArgs & " " & rawArg
    End If
  Next
End If

psExe = shell.ExpandEnvironmentStrings("%SystemRoot%") & "\System32\WindowsPowerShell\v1.0\powershell.exe"
cmd = """" & psExe & """ -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & ps1Path & """" & extraArgs
shell.Run cmd, 0, False
