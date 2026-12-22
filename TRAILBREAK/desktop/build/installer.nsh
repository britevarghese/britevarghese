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
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    DeleteRegValue HKCU "${GPU_PREFERENCES}" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${EndIf}
!macroend
