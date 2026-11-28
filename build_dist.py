import os
import shutil
import urllib.request
import subprocess
import glob
import zipfile

def main():
    dist_dir = "dist/MiyabiAddressBookApp"
    python_dir_name = "python-3.14.7-embed-amd64"
    python_src = os.path.join(os.path.dirname(os.path.abspath(__file__)), python_dir_name)
    
    if not os.path.exists(python_src):
        print(f"Python embedded environment not found. Downloading...")
        version = python_dir_name.split("-")[1]
        zip_name = f"{python_dir_name}.zip"
        zip_url = f"https://www.python.org/ftp/python/{version}/{zip_name}"
        zip_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), zip_name)
        
        try:
            print(f"Downloading from {zip_url}...")
            urllib.request.urlretrieve(zip_url, zip_path)
            print("Extracting...")
            with zipfile.ZipFile(zip_path, 'r') as zip_ref:
                zip_ref.extractall(python_src)
            os.remove(zip_path)
        except Exception as e:
            print(f"Failed to download or extract Python: {e}")
            if os.path.exists(zip_path):
                os.remove(zip_path)
            return
    
    print(f"Preparing distribution in {dist_dir}...")
    if os.path.exists(dist_dir):
        shutil.rmtree(dist_dir)
    
    os.makedirs(dist_dir)
    
    # 1. Copy python embed
    print("Copying embedded Python...")
    python_dest = os.path.join(dist_dir, "python")
    shutil.copytree(python_src, python_dest)
    
    # 2. Uncomment import site in ._pth file
    print("Enabling site packages in embedded Python...")
    pth_files = glob.glob(os.path.join(python_dest, "*._pth"))
    for pth in pth_files:
        with open(pth, "r") as f:
            lines = f.readlines()
        with open(pth, "w") as f:
            for line in lines:
                if line.strip() == "#import site":
                    f.write("import site\n")
                else:
                    f.write(line)
                    
    # 3. Install pip
    print("Installing pip...")
    get_pip_path = os.path.join(dist_dir, "get-pip.py")
    urllib.request.urlretrieve("https://bootstrap.pypa.io/get-pip.py", get_pip_path)
    
    python_exe = os.path.join(python_dest, "python.exe")
    subprocess.run([python_exe, get_pip_path], check=True)
    os.remove(get_pip_path)
    
    # 4. Copy app and docs files
    print("Copying application files...")
    shutil.copytree("app", os.path.join(dist_dir, "app"))
    if os.path.exists("docs"):
        shutil.copytree("docs", os.path.join(dist_dir, "docs"))
    for file in ["requirements.txt", "settings.json", "README.md"]:
        if os.path.exists(file):
            shutil.copy(file, dist_dir)
            
    # 5. Install dependencies
    print("Installing build dependencies (setuptools, wheel)...")
    subprocess.run([python_exe, "-m", "pip", "install", "setuptools", "wheel"], check=True)
    
    print("Installing requirements...")
    subprocess.run([python_exe, "-m", "pip", "install", "-r", os.path.join(dist_dir, "requirements.txt")], check=True)
    
    # 6. Create start.bat
    print("Creating startup script...")
    start_bat_content = """@echo off
cd /d "%~dp0"

REM Check if port 8000 is already in use
netstat -ano | findstr :8000 | findstr LISTENING >nul
if not errorlevel 1 (
    echo Server is already running on port 8000.
    echo Opening browser...
    start http://127.0.0.1:8000
    goto :eof
)

python\\python.exe app\\main.py --hide-console %*
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to start the application.
    pause
)
"""
    with open(os.path.join(dist_dir, "start.bat"), "w") as f:
        f.write(start_bat_content)
        
    print(f"Build complete in {dist_dir}!")

if __name__ == "__main__":
    main()
