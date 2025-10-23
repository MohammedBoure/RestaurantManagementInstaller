const DEFAULT_BASE_URL = "mynodehun.duckdns.org:8080";
const storedIp = localStorage.getItem("backend_ip");
const BASE_URL = storedIp || DEFAULT_BASE_URL;
