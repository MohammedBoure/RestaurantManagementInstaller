import subprocess
import os
import sys
import time
from typing import List

# --- Global Configuration and Utilities ---

# Determine the absolute base directory of the project, accounting for PyInstaller freezing.
if getattr(sys, 'frozen', False):
    # If the application is a frozen executable (e.g., created by PyInstaller)
    BASE_PROJECT_DIR = os.path.dirname(sys.executable)
else:
    # If running from a standard Python interpreter
    BASE_PROJECT_DIR = os.path.dirname(os.path.abspath(__file__))

def check_docker_status() -> bool:
    """Checks if the Docker daemon is running by executing 'docker info'."""
    print("--- Checking Docker Daemon Status ---")
    try:
        # Check=True will raise CalledProcessError if the command fails (e.g., Docker not running)
        subprocess.run(['docker', 'info'], check=True, capture_output=True, text=True, timeout=10)
        print("SUCCESS: Docker daemon is running.")
        return True
    except subprocess.TimeoutExpired:
        print("ERROR: 'docker info' command timed out. Docker might be slow to respond.")
        return False
    except subprocess.CalledProcessError:
        print("ERROR: Docker daemon not running or 'docker' command not found. Please ensure Docker Desktop is active.")
        return False
    except FileNotFoundError:
        print("ERROR: 'docker' command not found. Ensure Docker is installed and in your PATH.")
        return False

# --------------------------------------------------------------------------------

def load_docker_images(base_dir: str) -> bool:
    """Loads Docker images from .tar files using 'docker load'."""
    docker_images_path = os.path.join(base_dir, 'Offline-Package', 'docker-images')
    # List of expected tar archives containing images
    tar_files: List[str] = ['caddy.tar', 'backend.tar', 'mariadb.tar']
    
    print("\n--- 1. Starting Docker Image Loading (docker load) ---\n")
    
    for file_name in tar_files:
        file_path = os.path.join(docker_images_path, file_name)
        if not os.path.exists(file_path):
            print(f"WARNING: Image file not found at: {file_path}. Skipping.")
            continue

        command = ['docker', 'load', '-i', file_path]
        print(f"INFO: Loading image from: {file_name}...")

        try:
            # Run the command with a relatively long timeout for large files
            subprocess.run(command, check=True, capture_output=True, text=True, timeout=600) 
            print(f"   SUCCESS: Successfully loaded {file_name}.")
        except subprocess.CalledProcessError as e:
            # Log errors but continue, as the image might already be loaded
            print(f"ERROR: Failed to load image {file_name}. Error: {e.stderr.strip()}")
        except Exception as e:
            print(f"ERROR: An unexpected error occurred during image loading: {e}")
            
    print("\n--- Docker image loading process completed ---\n")
    # Return True regardless of minor loading errors, as often the image is pre-loaded
    return True

# --------------------------------------------------------------------------------

def check_required_files_and_create_volumes(base_dir: str) -> bool:
    """Checks for essential config files, creates volume directories, and ensures 'docker-compose.yml' exists."""
    
    # Configuration files that need to exist (created as placeholders if missing)
    required_text_files = [
        ('Caddyfile', "Caddy configuration file."),
        ('.env', "Database environment variables (DB_USER, DB_PASSWORD, etc.).")
    ]
    
    # Host directories required for container volumes (data persistence/uploads)
    required_host_dirs = [
        'RestaurantManagement-BackEnd/static/uploads',
        'RestaurantManagement-Back-End/backups',
        'RestaurantManagement-BackEnd/archives',
        'RestaurantManagement-FrontEnd/src' # May be needed for bind mounts
    ]

    all_present = True

    print("\n--- Checking Required Project Components and Creating Volumes ---")
    
    # 1. Create Host Volume Directories
    for dirname in required_host_dirs:
        path = os.path.join(base_dir, dirname)
        if not os.path.isdir(path):
            try:
                # Create the directory recursively if it does not exist
                os.makedirs(path, exist_ok=True) 
                print(f"   Created missing volume directory: {dirname}")
            except OSError as e:
                print(f"ERROR: Failed to create directory {dirname}: {e}")
                all_present = False

    # 2. Check and Create Placeholder Config Files
    for filename, purpose in required_text_files:
        path = os.path.join(base_dir, filename)
        if not os.path.exists(path):
            try:
                # Create file and write default/placeholder content
                with open(path, 'w') as f:
                    if filename == 'Caddyfile':
                        # Minimal Caddyfile placeholder for serving static content
                        f.write("# Caddyfile Placeholder\n:80 {\n  root * /srv/frontend\n  file_server\n}\n")
                    elif filename == '.env':
                        # Default .env content for MariaDB setup
                        f.write(f"DB_USER=root\nDB_PASSWORD=root\nDB_NAME=restaurant_db\n")

                print(f"   Created missing placeholder file: {filename}. PLEASE REVIEW AND UPDATE CONFIGURATION.")
            except (OSError, IOError) as e:
                print(f"ERROR: File I/O error creating file {filename}: {e}")
                all_present = False
            except Exception as e:
                print(f"ERROR: Unexpected error creating file {filename}: {e}")
                all_present = False
        else:
            print(f"   Found required file: {filename}")

    # 3. Final Check for Docker Compose file
    docker_compose_file = os.path.join(base_dir, 'docker-compose.yml')
    if not os.path.exists(docker_compose_file):
        print(f"ERROR: Essential file 'docker-compose.yml' not found at {docker_compose_file}.")
        all_present = False
        
    if not all_present:
        print("\nACTION REQUIRED: Please resolve the missing component(s) before proceeding.")
        
    return all_present

# --------------------------------------------------------------------------------

def start_project_containers(base_dir: str) -> bool:
    """Starts/updates containers using Docker Compose."""
    
    # Change directory to the location of docker-compose.yml
    try:
        os.chdir(base_dir) 
    except FileNotFoundError:
        print(f"FATAL ERROR: Base directory not found: {base_dir}")
        return False

    print("\n--- 2. Starting Containers (docker compose up -d) ---\n")

    # Command to run services in detached mode (-d) and ensure a fresh start
    command = ['docker', 'compose', 'up', '-d', '--force-recreate'] 
    
    try:
        # Execute the command, which handles creating networks, volumes, and containers
        process = subprocess.run(command, check=True, capture_output=True, text=True, timeout=600)
        
        print("\n" + "=" * 60)
        print("SUCCESS: All services have been started.")
        print("You can monitor the containers with the command: docker ps")
        print("Access service logs with: docker compose logs -f")
        print("=" * 60)
        
        # Optionally print the stdout/stderr for detailed output
        if process.stdout.strip():
             print(f"\n[Docker Compose STDOUT]:\n{process.stdout.strip()}")
        if process.stderr.strip():
             # Often stderr contains warnings even on success, so we log it
             print(f"\n[Docker Compose STDERR]:\n{process.stderr.strip()}")

        return True

    except subprocess.CalledProcessError as e:
        print(f"FATAL ERROR: Docker Compose startup failed. Return Code: {e.returncode}")
        print(f"Error Details:\n{e.stderr.strip()}")
        print("Please check Docker logs for specific container failures (e.g., resource allocation, volume errors).")
        return False
    except Exception as e:
        print(f"FATAL ERROR: An unexpected exception occurred during execution: {e}")
        return False

# --------------------------------------------------------------------------------

if __name__ == "__main__":
    
    # Check 1: Ensure Docker is running
    if not check_docker_status():
        # Exit if the Docker daemon is not available
        sys.exit(1)

    # Step 1: Load offline Docker images
    # Errors here are non-critical as images might be pre-loaded, so we ignore the return value
    load_docker_images(BASE_PROJECT_DIR) 
        
    # Step 2: Validate project structure and create necessary host resources
    if check_required_files_and_create_volumes(BASE_PROJECT_DIR):
        
        # Step 3: Start the containerized services
        start_project_containers(BASE_PROJECT_DIR)

    # Note: No pause_exit() function is used here, so the window will close if not run from a terminal.