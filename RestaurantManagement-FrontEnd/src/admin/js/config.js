const DEFAULT_BASE_URL = "105.110.121.54:8080";
const storedIp = localStorage.getItem("backend_ip");
const BASE_URL = storedIp || DEFAULT_BASE_URL;
