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
  pause
  exit /b 1
)

if not exist ".git" (
  echo [1] Khoi tao Git...
  git init
)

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

rem --- Commit thay doi tren may ---
echo.
echo [2] Gom thay doi tren may...
git add -A
git diff --cached --quiet
if errorlevel 1 goto do_commit
echo Khong co thay doi moi tren may.
goto sync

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

rem --- Dong bo: lay cac bai da dang tu trang admin ve truoc khi day len ---
:sync
git branch -M main
echo.
echo [3] Dong bo voi GitHub...
git fetch origin
git rev-parse --verify --quiet origin/main >nul
if errorlevel 1 goto push_now

git merge-base HEAD origin/main >nul 2>nul
if errorlevel 1 goto unrelated

git pull --rebase origin main
if errorlevel 1 (
  git rebase --abort >nul 2>nul
  echo.
  echo [LOI] File tren may va tren GitHub bi xung dot ^(thuong la data/songs.js^).
  echo       Khong co gi bi mat. Hay chup man hinh nay va hoi lai.
  pause
  exit /b 1
)
goto push_now

:unrelated
echo.
echo [!] Repo tren GitHub co lich su khac han tren may ^(vd: README tao san khi lap repo^).
echo     CHI chon Y neu repo tren GitHub CHUA co bai hat nao dang tu admin.
set "ANS="
set /p "ANS=Ghi de noi dung tren GitHub bang code tren may? (Y/N): "
if /i not "%ANS%"=="Y" (
  echo Da huy. Khong thay doi gi tren GitHub.
  pause
  exit /b 1
)
git push -u origin main --force-with-lease=main:origin/main
if errorlevel 1 goto push_fail
goto done

:push_now
echo.
echo [4] Day len GitHub ^(lan dau co the hien cua so dang nhap^)...
git push -u origin main
if errorlevel 1 goto push_fail
goto done

:push_fail
echo [LOI] Khong day len duoc. Kiem tra mang, dang nhap GitHub hoac quyen truy cap repo.
pause
exit /b 1

:done
echo.
echo ============================================
echo   XONG!
echo   Lan DAU: vao repo ^> Settings ^> Pages
echo     Source: Deploy from a branch
echo     Branch: main  /  (root)  ^> Save
echo.
echo   Trang web: %SITE%
echo   Admin:     %SITE%admin.html
echo   ^(cap nhat sau khoang 1 phut^)
echo ============================================
pause
