; What TRAILBREAK's installer does beside electron-builder's own (package.json build.nsis; found by its name in
; build/). It never asks for an administrator: it installs for the player alone, into a folder they may write to.
!include LogicLib.nsh

!define GPU_PREFERENCES "Software\Microsoft\DirectX\UserGpuPreferences"
!define MUI_DIRECTORYPAGE_TEXT_TOP "TRAILBREAK installs for you alone, so no administrator is needed. Keep this folder, or choose another of your own (not Program Files or Windows, which need an administrator)."

!ifndef BUILD_UNINSTALLER
  ; (the page asking "for me, or for everyone who uses this computer" is left out: everyone's needs an administrator)
  !macro customInstallMode
    StrCpy $isForceCurrentInstall "1"
  !macroend

  ; Next is greyed out while the folder chosen is one only an administrator can write to
  !macro refuseUnder FOLDER
    StrLen $0 "${FOLDER}"
    ${If} $0 > 3
      StrCpy $1 $INSTDIR $0
      ${If} $1 == "${FOLDER}"
        StrCpy $2 "1"
      ${EndIf}
    ${EndIf}
  !macroend

  Function .onVerifyInstDir
    Push $0
    Push $1
    Push $2
    StrCpy $2 "0"
    !insertmacro refuseUnder "$PROGRAMFILES64"
    !insertmacro refuseUnder "$PROGRAMFILES32"
    !insertmacro refuseUnder "$WINDIR"
    ${If} $2 == "1"
      Pop $2
      Pop $1
      Pop $0
      Abort
    ${EndIf}
    Pop $2
    Pop $1
    Pop $0
  FunctionEnd

  ; an update (started by the game itself as it closes: ../updates.js) shows how far it is and asks for nothing: the pages
  ; before are skipped already, the last one here, where the game opens again if the player pressed Restart and update
  Var headTitle
  Var headText
  !macro customInit
    StrCpy $headTitle "Installing TRAILBREAK"
    StrCpy $headText "All of the game is copied to this PC: it takes a minute or two."
    ${If} ${isUpdated}
      StrCpy $headTitle "Updating TRAILBREAK"
      ${If} ${isForceRun}
        StrCpy $headText "About a minute. The game opens again by itself."
      ${Else}
        StrCpy $headText "About a minute. This window closes by itself: open the game after that."
      ${EndIf}
    ${EndIf}
  !macroend
  !macro customPageAfterChangeDir
    !define MUI_PAGE_HEADER_TEXT "$headTitle"
    !define MUI_PAGE_HEADER_SUBTEXT "$headText"
  !macroend

  !macro customFinishPage
    Function StartApp
      ${If} ${isUpdated}
        StrCpy $1 "--updated"
      ${Else}
        StrCpy $1 ""
      ${EndIf}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
    FunctionEnd
    Function noFinishPageIfUpdated
      ${If} ${isUpdated}
        ${If} ${isForceRun}
          HideWindow
          Call StartApp
        ${EndIf}
        Abort
      ${EndIf}
    FunctionEnd
    !define MUI_PAGE_CUSTOMFUNCTION_PRE noFinishPageIfUpdated
    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    !insertmacro MUI_PAGE_FINISH
  !macroend

  ; An old copy put in "for everyone who uses this computer" (installers before 0.1.25 offered that) stays where it is, an
  ; administrator's: its icon would go on opening the old game beside this one. Offered to be taken off, once this is in.
  !macro removeForEveryone
    ${If} $installMode != "all"
    ${AndIfNot} ${Silent}
    ${AndIfNot} ${isUpdated}
      ReadRegStr $R7 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
      ${If} $R7 != ""
      ${AndIf} ${FileExists} "$R7\Uninstall ${PRODUCT_FILENAME}.exe"
        MessageBox MB_YESNO|MB_ICONQUESTION "An older TRAILBREAK is on this PC too, installed for everyone:$\r$\n$R7$\r$\n$\r$\nIts icon would still open the old game. Remove it? Windows asks for an administrator. Your career stays." /SD IDNO IDNO keepIt
          ExecShellWait "runas" "$R7\Uninstall ${PRODUCT_FILENAME}.exe" "/allusers /S"
        keepIt:
      ${EndIf}
    ${EndIf}
  !macroend
!endif

; The faster graphics chip for the game, as Windows' own Settings > Display > Graphics > High performance sets it: kept
; for this user (no administrator), and a choice the player has made there themselves is left as it is.
!macro customInstall
  Push $0
  ReadRegStr $0 HKCU "${GPU_PREFERENCES}" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${If} $0 == ""
    WriteRegStr HKCU "${GPU_PREFERENCES}" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "GpuPreference=2;"
  ${EndIf}
  Pop $0
  !insertmacro removeForEveryone
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    DeleteRegValue HKCU "${GPU_PREFERENCES}" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${EndIf}
!macroend
