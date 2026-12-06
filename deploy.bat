@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "REPO=https://github.com/NguyenTanYen/music_web.git"
set "SITE=https://nguyentanyen.github.io/music_web/"

echo ============================================
echo   DAY TRANG WEB NHAC LEN GITHUB
echo   Repo: %REPO%
echo ============================================
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo [LOI] May chua cai Git. Tai tai: https://git-scm.com/download/win
  echo Cai xong thi chay lai file nay.
  pause
  exit /b 1
)

rem --- Khoi tao repo lan dau ---
if not exist ".git" (
  echo [1] Khoi tao Git...
  git init
)

rem --- Ten va email cho commit (chi hoi lan dau) ---
git config user.name >nul 2>nul
if errorlevel 1 goto ask_name
goto check_email
:ask_name
set /p "GNAME=Nhap ten hien thi (vd: Nguyen Tan Yen): "
git config user.name "%GNAME%"
:check_email
git config user.email >nul 2>nul
if errorlevel 1 goto ask_email
goto set_remote
:ask_email
set /p "GMAIL=Nhap email tai khoan GitHub: "
git config user.email "%GMAIL%"

:set_remote
git remote get-url origin >nul 2>nul
if errorlevel 1 (
  git remote add origin %REPO%
) else (
  git remote set-url origin %REPO%
)

rem --- Commit ---
echo.
echo [2] Gom thay doi...
git add -A
git diff --cached --quiet
if errorlevel 1 goto do_commit
echo Khong co thay doi moi de commit.
goto do_push

:do_commit
set "MSG="
set /p "MSG=Noi dung commit (Enter de dung mac dinh): "
if "%MSG%"=="" set "MSG=Cap nhat trang web nhac %date% %time:~0,5%"
git commit -m "%MSG%"
if errorlevel 1 (
  echo [LOI] Commit that bai.
  pause
  exit /b 1
)

:do_push
git branch -M main
echo.
echo [3] Day len GitHub (lan dau co the hien cua so dang nhap GitHub)...
git push -u origin main
if not errorlevel 1 goto done

echo.
echo [!] GitHub tu choi vi tren repo da co commit khac (vd: file README tao san).
echo     Neu repo chi moi co README mac dinh, ban co the ghi de bang code tren may.
set "ANS="
set /p "ANS=Ghi de noi dung tren GitHub bang code tren may? (Y/N): "
if /i not "%ANS%"=="Y" (
  echo Da huy. Khong thay doi gi tren GitHub.
  pause
  exit /b 1
)
git fetch origin
git push -u origin main --force-with-lease
if errorlevel 1 (
  echo [LOI] Van khong day len duoc. Kiem tra mang hoac quyen truy cap repo.
  pause
  exit /b 1
)

:done
echo.
echo ============================================
echo   XONG! Code da len: %REPO:.git=%
echo.
echo   Lan DAU: vao repo ^> Settings ^> Pages
echo     Source: Deploy from a branch
echo     Branch: main  /  (root)  ^> Save
echo   Doi 1-2 phut, trang web chay tai:
echo     %SITE%
echo ============================================
pause
