[Setup]
AppName=MiyabiAddressBookApp
AppVersion=1.0
DefaultDirName={userappdata}\MiyabiAddressBookApp
DefaultGroupName=MiyabiAddressBookApp
OutputDir=dist
OutputBaseFilename=MiyabiAddressBookApp_Installer
Compression=lzma
SolidCompression=yes
PrivilegesRequired=lowest
DisableProgramGroupPage=yes

[Languages]
Name: "japanese"; MessagesFile: "compiler:Languages\Japanese.isl"

[Files]
Source: "dist\MiyabiAddressBookApp\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\雅_宛名管理・印刷"; Filename: "{app}\start.bat"; IconFilename: "{app}\app\assets\favicon.ico"
Name: "{userdesktop}\雅_宛名管理・印刷"; Filename: "{app}\start.bat"; IconFilename: "{app}\app\assets\favicon.ico"

[Run]
Filename: "{app}\start.bat"; Description: "Launch MiyabiAddressBookApp"; Flags: nowait postinstall skipifsilent
