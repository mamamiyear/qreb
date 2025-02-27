package common

import "flag"

type ServerArguments struct {
	HttpServerPort  int    `json:"http_server_port"`
	HttpsServerPort int    `json:"https_server_port"`
	LogPath         string `json:"log_path"`
	IsDebugMode     bool   `json:"debug_mode"`
	RuntimeConfig   string `json:"runtime_config"`
	CertificateFile string `json:"certificate_file"`
	PrivateKeyFile  string `json:"private_key_file"`
}

var Arguments ServerArguments

func ParseArguments() {
	flag.IntVar(&Arguments.HttpServerPort, "http_port", 10080, "service port")
	flag.IntVar(&Arguments.HttpsServerPort, "https_port", 10443, "service port")
	flag.StringVar(&Arguments.LogPath, "log", "./app.log", "log file path")
	flag.BoolVar(&Arguments.IsDebugMode, "debug", false, "specific debug mode")
	flag.StringVar(&Arguments.RuntimeConfig, "config", "./qreb.rc.yaml", "runtime config file path")
	flag.StringVar(&Arguments.CertificateFile, "cert", "./qreb.svc.mamamiyear.site.pem", "certificate file path")
	flag.StringVar(&Arguments.PrivateKeyFile, "pkey", "./qreb.svc.mamamiyear.site.key", "private key file path")
	flag.Parse()
}
