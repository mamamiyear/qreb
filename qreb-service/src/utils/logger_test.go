package utils

import (
	log "github.com/sirupsen/logrus"
	"testing"
	"time"
)

func TestPrintLog(t *testing.T) {
	InitLogger("./app.log", log.TraceLevel)
	log.Trace("Trace message")
	log.Debug("Debug message")
	log.Info("Info message")
	log.Warn("Warn message")
	log.Error("Error message")
	//log.Fatal("Fatal message")
	//log.Panic("Panic message")
}

func TestPrintTooMuchLogs(t *testing.T) {
	InitLogger("./app.log", log.TraceLevel)
	for i := 0; i < 10240; i++ {
		time.Sleep(time.Millisecond)
		log.Trace("  This is a Trace message, and there is the more information longer.")
		log.Debug("  This is a Debug message, and there is the more information longer.")
		log.Info("   This is an Info  message, and there is the more information longer.")
		log.Warn("This is a Warn  message, and there is the more information longer.")
		log.Error("  This is an Error message, and there is the more information longer.")
		//log.Fatal("Fatal message, and this is the more information for make the log longer")
		//log.Panic("Panic message, and this is the more information for make the log longer")
	}

}

func TestPrintFieldsLog(t *testing.T) {
	InitLogger("./app.log", log.TraceLevel)
	log.WithFields(log.Fields{
		"client_ip": "192.168.0.1",
		"method":    "GET",
		"path":      "/ping",
	}).Info("Request:")
}
