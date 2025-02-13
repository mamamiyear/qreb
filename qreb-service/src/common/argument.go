package common

import "flag"

type ServerArguments struct {
	ServerPort    int    `json:"server_port"`
	LogPath       string `json:"log_path"`
	IsDebugMode   bool   `json:"debug_mode"`
	RuntimeConfig string `json:"runtime_config"`
}

var Arguments ServerArguments

func ParseArguments() {
	flag.IntVar(&Arguments.ServerPort, "port", 10089, "service port")
	flag.StringVar(&Arguments.LogPath, "log", "./app.log", "log file path")
	flag.BoolVar(&Arguments.IsDebugMode, "debug", false, "specific debug mode")
	flag.StringVar(&Arguments.RuntimeConfig, "config", "./qreb.rc.yaml", "runtime config file path")
	flag.Parse()
}
