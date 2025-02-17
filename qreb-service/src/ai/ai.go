package ai

import (
	"code.mamaiyear.site/qreb/src/common"
	"fmt"
	log "github.com/sirupsen/logrus"
)

type Service interface {
	InitAIService() error
	Translate(content string, src, dst common.Language) (string, error)
	//DetermineType(content string) (string, error)
	ExtractWords(content string) ([]string, error)
}

const (
	SupplierMock    = "mock"
	SupplierVolcano = "volcano"
)

var service Service

func Init(supplier string) (err error) {
	if service != nil {
		log.Warnf("ai service already init")
		return nil
	}
	switch supplier {
	case SupplierMock:
		service = &MockService{}
	case SupplierVolcano:
		service = &VolcanoService{}
	default:
		log.Errorf("not support ai supplier %s", supplier)
		return fmt.Errorf("not support ai supplier %s", supplier)
	}
	err = service.InitAIService()
	if err != nil {
		log.Errorf("init doubao service failed: %s", err.Error())
		return err
	}
	log.Infof("init ai service by supplier %s successfully", supplier)
	return
}

func GetAiService() Service {
	return service
}
