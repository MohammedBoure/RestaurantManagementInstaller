# RestaurantManagement Installer

The `RestaurantManagement_installer` project is an automated tool designed to streamline the setup and deployment of the `RestaurantManagement` application using Docker. It facilitates the installation of the necessary Docker images and configurations for the restaurant management system, which includes a Python-based backend, a web-based frontend, and a MariaDB database. The installer is particularly useful for deploying the application in offline environments by utilizing pre-saved Docker images stored in the `Offline-Package/docker-images` directory.

## Project Structure

Below is the directory structure of the `RestaurantManagement_installer` project:

```
C:\Users\AES\Desktop\RestaurantManagement_installer
RestaurantManagement_installer/
├── Offline-Package/
│   ├── docker-images/
│   │   ├── backend.tar
│   │   ├── caddy.tar
│   │   └── mariadb.tar
│   └── DockerInstaller.exe
├── RestaurantManagement-BackEnd/
│   ├── archives/
│   │   └── deep_archive_20251021_192947.zip
│   ├── static/
│   │   ├── uploads/
│   │   │   └── menu_items/
├── RestaurantManagement-FrontEnd/
│   └── [Frontend project files]
├── .env
├── Caddyfile
├── docker-compose.yml
├── docker_all_deleter.txt [16 lines, 901.0B]
├── load_images.py [176 lines, 7.7KB]
└── main.py [254 lines, 10.3KB]

Total folders: 36
Total files: 111
Total lines: 15,313
Total size: 2.1MB

File types:
- .css: 20 files (2,646 lines, 602.3KB)
- .js: 34 files (8,389 lines, 1.2MB)
- .html: 25 files (3,275 lines, 198.3KB)
- .md: 4 files (557 lines, 25.5KB)
- .txt: 1 files (16 lines, 901.0B)
- .py: 2 files (430 lines, 17.9KB)
```

## Overview

The `RestaurantManagement_installer` is a specialized tool for automating the installation of the `RestaurantManagement` application, a comprehensive system for managing restaurant operations such as menu items, orders, inventory, reservations, and payments. The installer leverages Docker to deploy the application using pre-built images stored in `Offline-Package/docker-images`. It includes a Python-based backend, a web-based frontend with interfaces for admin, chef, and waiter roles, and a MariaDB database.

Key features include:
- Automated Docker image loading and container setup.
- Support for offline deployment using pre-saved Docker images.
- Multi-language support (Arabic and French) for the frontend.
- Interfaces for admin, chef, and waiter roles.

## Prerequisites

- **Docker** and **Docker Compose** installed on the target machine.
- **Python 3.8+** for running the installer scripts (`main.py` and `load_images.py`).
- The following files in the `Offline-Package` directory:
  - `DockerInstaller.exe`
  - `docker-images/backend.tar`
  - `docker-images/caddy.tar`
  - `docker-images/mariadb.tar`
- Access to the `RestaurantManagement` project repository for obtaining the required Docker images: [https://github.com/MohammedBoure/RestaurantManagement](https://github.com/MohammedBoure/RestaurantManagement).

**Note**: The `DockerInstaller.exe`, `backend.tar`, `caddy.tar`, and `mariadb.tar` files are essential for the installer to function correctly. Due to their large size, they are not included in this repository but can be obtained from the main `RestaurantManagement` project repository linked above.

## Obtaining Required Files

To acquire the necessary files for offline installation:
1. Visit the `RestaurantManagement` GitHub repository: [https://github.com/MohammedBoure/RestaurantManagement](https://github.com/MohammedBoure/RestaurantManagement).
2. Follow the instructions in the repository's `README.md` to build or download the following Docker images:
   - `backend.tar`: The custom-built backend image for the `RestaurantManagement` application.
   - `caddy.tar`: The Caddy web server image (`caddy:2-alpine`).
   - `mariadb.tar`: The MariaDB database image (`mariadb:10.6`).
3. Download the `DockerInstaller.exe` from the repository or follow the provided instructions to generate it.

## Setup Instructions

1. **Clone the Repository**:
   ```bash
   git clone <this-repository-url>
   cd RestaurantManagement_installer
   ```

2. **Ensure Required Files**:
   - Place the `DockerInstaller.exe`, `backend.tar`, `caddy.tar`, and `mariadb.tar` files in the `Offline-Package/docker-images` directory.
   - If these files are missing, obtain them from [https://github.com/MohammedBoure/RestaurantManagement](https://github.com/MohammedBoure/RestaurantManagement).

3. **Run the Installer**:
   - Execute the main installer script to set up the application:
     ```bash
     python main.py
     ```
   - Alternatively, use the `DockerInstaller.exe` for a graphical or automated installation process (refer to the repository documentation for specific usage).

4. **Load Docker Images**:
   - Use the provided `load_images.py` script to load the Docker images:
     ```bash
     python load_images.py
     ```
   - This script automates the loading of `backend.tar`, `caddy.tar`, and `mariadb.tar` from the `Offline-Package/docker-images` directory.

5. **Run the Application**:
   - Start the application using Docker Compose:
     ```bash
     docker-compose up -d
     ```
   - The application should be accessible at `http://localhost` (or the configured address).

## Managing Docker Images Locally

This section provides instructions for building, saving, and loading Docker images locally for offline use. The images are stored in the `Offline-Package/docker-images` directory for easy distribution or deployment in environments without internet access.

### Building Docker Images
The project uses three Docker images:
1. **Backend Image**: Built from the `Dockerfile` in the main `RestaurantManagement` project.
2. **Caddy Image**: Uses the official `caddy:2-alpine` image.
3. **MariaDB Image**: Uses the official `mariadb:10.6` image.

To build the backend image:
1. Clone the main `RestaurantManagement` repository:
   ```bash
   git clone https://github.com/MohammedBoure/RestaurantManagement
   cd RestaurantManagement
   ```
2. Build the backend image using the `docker-compose.yml` configuration:
   ```bash
   docker-compose build backend
   ```
   This will create an image named `restaurantmanagement-backend` (or similar, based on the project configuration).

### Saving Docker Images Locally
To save the Docker images to the `Offline-Package/docker-images` directory:
1. Save the backend image:
   ```bash
   docker save -o Offline-Package/docker-images/backend.tar restaurantmanagement-backend
   ```
2. Save the MariaDB image (if pulled):
   ```bash
   docker pull mariadb:10.6
   docker save -o Offline-Package/docker-images/mariadb.tar mariadb:10.6
   ```
3. Save the Caddy image (if pulled):
   ```bash
   docker pull caddy:2-alpine
   docker save -o Offline-Package/docker-images/caddy.tar caddy:2-alpine
   ```

The `.tar` files will be stored in `Offline-Package/docker-images`.

### Loading Docker Images Locally
To load the saved Docker images in an offline environment:
1. Navigate to the `Offline-Package/docker-images` directory:
   ```bash
   cd Offline-Package/docker-images
   ```
2. Load the backend image:
   ```bash
   docker load -i backend.tar
   ```
3. Load the MariaDB image:
   ```bash
   docker load -i mariadb.tar
   ```
4. Load the Caddy image:
   ```bash
   docker load -i caddy.tar
   ```

### Verifying Loaded Images
To confirm that the images have been loaded correctly:
```bash
docker images
```
This will list all available images, including `restaurantmanagement-backend`, `mariadb:10.6`, and `caddy:2-alpine`.

### Running the Application with Loaded Images
1. Ensure the `.env`, `Caddyfile`, `docker-compose.yml`, and other configuration files are available in the offline environment.
2. Copy the `Offline-Package/docker-images` directory to the target machine.
3. Load the images as described above.
4. Run the application using Docker Compose:
   ```bash
   docker-compose up -d
   ```

### Notes
- Ensure that the `docker-compose.yml` file references the correct image names and tags.
- If you modify the `Dockerfile` or `docker-compose.yml` in the main `RestaurantManagement` project, rebuild the backend image before saving it.
- The `Offline-Package/docker-images` directory can be used to distribute images to other machines or environments without internet access.
- Regularly update the base images (`mariadb:10.6`, `caddy:2-alpine`) by pulling newer versions when internet access is available, then save and distribute them as needed.

## Directory Details

- **Offline-Package/**:
  - `docker-images/`: Contains the Docker images (`backend.tar`, `caddy.tar`, `mariadb.tar`) and the `DockerInstaller.exe` for automated installation.
- **RestaurantManagement-BackEnd/**:
  - `archives/`: Stores archived files (e.g., `deep_archive_20251021_192947.zip`).
  - `static/uploads/`: Directory for uploaded files like menu item images.
- **RestaurantManagement-FrontEnd/**:
  - Contains the frontend project files, including HTML, CSS, and JavaScript for admin, chef, and waiter interfaces, with support for desktop and mobile views.
- **Root Directory**:
  - `.env`: Environment variables for configuration (e.g., database credentials).
  - `Caddyfile`: Configuration for the Caddy web server.
  - `docker-compose.yml`: Defines the Docker services (backend, database, Caddy).
  - `docker_all_deleter.txt`: Utility file for cleaning up Docker resources.
  - `load_images.py`: Python script to automate loading of Docker images.
  - `main.py`: Main installer script for setting up the application.

## Contributing

1. Fork the repository.
2. Create a feature branch:
   ```bash
   git checkout -b feature/your-feature
   ```
3. Commit changes:
   ```bash
   git commit -m "Add your feature"
   ```
4. Push to the branch:
   ```bash
   git push origin feature/your-feature
   ```
5. Open a pull request.

Use `commit_msg` or `commit_msgs` for consistent commit messages and `git_push.sh` for streamlined Git operations.

## License

This project is licensed under the MIT License. See the `LICENSE` file for details (if applicable).

## Contact

For issues or inquiries, please contact the project maintainers or open an issue on the repository: [https://github.com/MohammedBoure/RestaurantManagement](https://github.com/MohammedBoure/RestaurantManagement).