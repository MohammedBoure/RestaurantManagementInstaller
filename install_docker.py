import os
import sys
import time
import subprocess
import winreg
import ctypes
from pathlib import Path # Not used, can be removed
import shutil # Not used, can be removed
import logging # Using standard logging is generally preferred over a custom function, but keeping 'log' for consistency

# --- Logging and Utility Functions ---

def log(message):
    """Simple timestamped logger used by the script."""
    # Using f-string for formatting is professional and readable
    print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {message}")

def pause_exit():
    """Pauses the script before exiting so the console window remains open."""
    print("\nPress ENTER to exit...")
    try:
        # Blocks until ENTER is pressed or Ctrl+C is hit
        input() 
    except KeyboardInterrupt:
        pass
    sys.exit(0)

def run_as_admin():
    """
    Relaunches the script with administrator privileges if not already running as admin.
    Keeps the console window open after script finish (/k).
    """
    try:
        # Check if the current user has administrative rights
        is_admin = ctypes.windll.shell32.IsUserAnAdmin()
    except:
        is_admin = False

    if not is_admin:
        log("[!] Administrator privileges required. Requesting elevation...\n")

        # Get the path to the current Python executable and script
        python_exe = os.path.abspath(sys.executable)
        script_path = os.path.abspath(sys.argv[0])
        
        # Prepare arguments, quoting them to handle spaces
        args = " ".join([f'"{a}"' for a in sys.argv[1:]])

        # Command to relaunch the script: cmd.exe /k "python_exe script_path args"
        # /k keeps the CMD window open after execution
        full_cmd = f'/k ""{python_exe}" "{script_path}" {args}"'

        # Relaunch using ShellExecute with 'runas' verb
        # 1 means SW_SHOWNORMAL (show the window normally)
        ctypes.windll.shell32.ShellExecuteW(
            None, "runas", "cmd.exe", full_cmd, None, 1
        )

        # Exit the non-elevated process
        sys.exit(0)

# --- Docker Installation and Path Configuration ---

def is_docker_installed():
    """Check if 'docker' command is available in the system PATH."""
    try:
        # Run 'docker --version' to test for installation.
        # shell=True is often required on Windows for subprocess to find the executable.
        result = subprocess.run(["docker", "--version"], capture_output=True, text=True, shell=True)
        return result.returncode == 0
    except FileNotFoundError:
        return False

def install_docker():
    """Install Docker from the specified offline installer package."""
    # Assuming the installer is in a specific subdirectory relative to the script
    installer_path = os.path.join(os.path.dirname(__file__), "Offline-Package", "DockerInstaller.exe")
    if not os.path.exists(installer_path):
        log(f"[ERROR] Docker installer not found at {installer_path}")
        pause_exit()
        
    log("[+] Starting Docker installation...")
    try:
        # Execute the installer and wait for it to finish (check=True raises error on non-zero exit)
        subprocess.run([installer_path], check=True)
    except subprocess.CalledProcessError:
        log("[✗] Docker installer execution failed.")
        pause_exit()
        
    log("[*] Waiting 20 seconds for installation to finish...")
    time.sleep(20) # Give the installer time to complete background tasks

def get_docker_path_candidates():
    """Provides common installation path candidates for the Docker binaries."""
    # Use environment variables for standard locations
    pf = os.environ.get("ProgramFiles", r"C:\Program Files")
    # LocalAppData is usually specific to the current user
    la = os.environ.get("LocalAppData", r"C:\Users\%USERNAME%\AppData\Local") 
    
    return [
        # Standard Program Files path
        os.path.join(pf, "Docker", "Docker", "resources", "bin"),
        # Standard Local AppData path
        os.path.join(la, "DockerDesktop", "resources", "bin"),
    ]

def ensure_docker_in_path():
    """
    Checks if Docker's binary directory is in the System PATH and adds it if not found.
    Requires administrator privileges to modify the System PATH.
    """
    current_path = os.environ.get("PATH", "")
    
    for path in current_path.split(";"):
        # Simple check: see if 'docker' is in any existing path part and if it's a directory
        if "docker" in path.lower() and os.path.isdir(path):
            log("[✓] Docker already in PATH.")
            return

    log("[*] Adding Docker to System PATH...")
    docker_paths = get_docker_path_candidates()

    for path in docker_paths:
        if os.path.exists(path):
            try:
                # Open the HKEY_LOCAL_MACHINE Environment key with full access
                key = winreg.OpenKey(
                    winreg.HKEY_LOCAL_MACHINE,
                    r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment",
                    0,
                    winreg.KEY_ALL_ACCESS,
                )
                
                # Get the existing PATH value and its type
                existing_path, reg_type = winreg.QueryValueEx(key, "Path")
                
                # Ensure the path is not duplicated and respects REG_EXPAND_SZ for dynamic paths
                if path not in existing_path:
                    new_path_value = existing_path.rstrip(';') + ";" + path
                    
                    # Write the updated PATH back to the registry
                    winreg.SetValueEx(key, "Path", 0, reg_type, new_path_value) 
                    winreg.CloseKey(key)
                    
                    # Update current environment for immediate use in this script session
                    os.environ["PATH"] = new_path_value 
                    
                    # Broadcast the environment change to notify other processes (requires win32api/win32con, not included here, but the registry change is the main goal)
                    
                    log(f"[✓] Added {path} to system PATH.")
                    return
                else:
                    log(f"[✓] {path} is already in system PATH but not detected in current session.")
                    return
            except PermissionError:
                log("[!] Permission denied while updating PATH. Ensure you run as administrator.")
                return
            except FileNotFoundError:
                 # 'Path' value not found, should not happen on Windows but handle defensively
                log("[!] System PATH registry value not found.")
                return
            except Exception as e:
                log(f"[!] Error modifying PATH registry: {e}")
                return

    log("[✗] Could not find Docker binary folder to add to PATH.")

# --- Docker Service and Application Management ---

def ensure_docker_service_running():
    """Check the status of the Docker Windows service and attempt to start it if stopped."""
    log("[*] Checking Docker service status (com.docker.service)...")
    try:
        # Check service status using 'sc query'
        result = subprocess.run(["sc", "query", "com.docker.service"], capture_output=True, text=True, shell=True)
        
        if "RUNNING" in result.stdout:
            log("[✓] Docker service is running.")
        else:
            log("[*] Attempting to start Docker service...")
            # Attempt to start the service using 'sc start'
            start_result = subprocess.run(["sc", "start", "com.docker.service"], check=False, capture_output=True, text=True, shell=True)
            
            # Check the output for success message
            if "SUCCESS" in start_result.stdout:
                log("[*] Waiting 5 seconds for service to stabilize...")
                time.sleep(5)
                log("[✓] Docker service started (attempted).")
            else:
                log(f"[!] Docker service start failed. Output: {start_result.stderr.strip()}")

    except Exception as e:
        log(f"[!] Error checking/starting Docker service: {e}")

    # Set service to auto-start on boot regardless of its current running status
    try:
        # Configure the service start type to 'auto'
        subprocess.run(["sc", "config", "com.docker.service", "start=", "auto"], check=False, shell=True)
        log("[✓] Docker service set to auto-start on boot.")
    except Exception as e:
        log(f"[!] Failed to set auto-start configuration: {e}")

def ensure_docker_desktop_autostart():
    """Creates a shortcut for Docker Desktop in the current user's Startup folder."""
    
    # Get the current user's Startup directory path
    startup_dir = os.path.join(os.environ.get("APPDATA"), r"Microsoft\Windows\Start Menu\Programs\Startup")
    # Standard location for the Docker Desktop executable
    docker_desktop_exe = r"C:\Program Files\Docker\Docker\Docker Desktop.exe"

    if not os.path.exists(docker_desktop_exe):
        log(f"[!] Docker Desktop executable not found at {docker_desktop_exe}. Skipping Startup shortcut creation.")
        return

    shortcut_path = os.path.join(startup_dir, "Docker Desktop.lnk")
    
    # Check if the shortcut already exists to avoid re-creation
    if os.path.exists(shortcut_path):
        log(f"[✓] Docker Desktop shortcut already exists in Startup folder.")
        return

    try:
        # These modules are necessary for programmatic creation of Windows shortcuts (.lnk files)
        import pythoncom
        from win32com.client import Dispatch

        # Create a shell link object
        shell_link = Dispatch('WScript.Shell').CreateShortcut(shortcut_path)
        shell_link.TargetPath = docker_desktop_exe
        shell_link.WorkingDirectory = os.path.dirname(docker_desktop_exe)
        shell_link.IconLocation = docker_desktop_exe
        shell_link.Save()
        log(f"[✓] Docker Desktop shortcut created in Startup folder: {shortcut_path}")
    except ImportError:
        # This occurs if pywin32 is not installed
        log("[!] Warning: pythoncom/win32com.client not found. Skipping Startup shortcut creation. You may need to install pywin32.")
    except Exception as e:
        log(f"[!] Failed to create Startup shortcut: {e}")

def start_docker_desktop():
    """Starts the Docker Desktop application non-blocking if it exists."""
    docker_desktop_exe = r"C:\Program Files\Docker\Docker\Docker Desktop.exe"
    
    if not os.path.exists(docker_desktop_exe):
        log(f"[!] Docker Desktop executable not found at {docker_desktop_exe}. Skipping start.")
        return False
        
    log("[*] Attempting to start Docker Desktop...")
    try:
        # subprocess.Popen is used to start the process and return immediately (non-blocking)
        subprocess.Popen([docker_desktop_exe])
        log("[✓] Docker Desktop application launch command sent.")
        # Brief pause to allow the application to begin initialization
        time.sleep(5) 
        return True
    except Exception as e:
        log(f"[!] Failed to launch Docker Desktop: {e}")
        return False

# --- Docker Engine Verification ---

def is_docker_engine_running():
    """Return True if Docker Engine responds to 'docker info' successfully."""
    try:
        # Run 'docker info' to verify communication with the daemon.
        # Use shell=True to respect the PATH changes made in the current session.
        # Set a timeout for responsiveness.
        result = subprocess.run(["docker", "info"], capture_output=True, text=True, timeout=10, shell=True)
        # Check return code and the presence of 'Server Version' in the output as a strong indicator
        return result.returncode == 0 and "Server Version" in result.stdout
    except Exception:
        # Catch Timeouts, OS errors, etc.
        return False

def ensure_docker_engine_running():
    """Poliing function to wait until the Docker Engine becomes available."""
    log("[*] Verifying Docker Engine status...")
    max_attempts = 10
    wait_time_sec = 8
    
    for i in range(max_attempts):
        if is_docker_engine_running():
            log("[✓] Docker Engine is running and responsive.")
            return True
        log(f"[*] Attempt {i+1}/{max_attempts}: Waiting {wait_time_sec} seconds for Docker Engine to start...")
        time.sleep(wait_time_sec)
        
    log(f"[✗] Docker Engine did not start automatically within the timeout ({max_attempts * wait_time_sec}s). Please check Docker Desktop application status.")
    return False

# ------------------------------------------------------------------------------
# Main Execution Block
# ------------------------------------------------------------------------------
if __name__ == "__main__":
    log("=== Docker Auto Installer ===\n")
    
    # 1. Request/Ensure Administrator Privileges
    # This must be the first step for System PATH and Service/Registry modifications
    run_as_admin()

    # 2. Installation if required
    if not is_docker_installed():
        install_docker()
    else:
        log("[✓] Docker is already installed (verified via 'docker --version').")

    # 3. Environment and Service Configuration (Requires Admin)
    ensure_docker_in_path()
    ensure_docker_service_running()
    # Desktop autostart setup (user-specific, not strictly admin required)
    ensure_docker_desktop_autostart() 
    
    # 4. Manually start the application to trigger the Engine start immediately
    # This is a key step since Docker Desktop is often not automatically running after installation
    start_docker_desktop()

    # 5. Verify Docker Engine status
    engine_ok = ensure_docker_engine_running()

    # 6. Final Status Message
    if is_docker_installed() and engine_ok:
        log("\n[✓] Docker installation and configuration completed successfully.")
        log("[✓] Docker Desktop has been launched and the Engine is responsive.")
        log("Please log out and back in, or restart your computer, for System PATH changes to take full effect in all new command prompts.")
    else:
        log("\n[✗] Docker installation or engine verification failed. Please check the logs above for errors.")

    pause_exit()