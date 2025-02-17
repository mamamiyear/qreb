package ai

import (
	"code.mamaiyear.site/qreb/src/common"
	"fmt"
	log "github.com/sirupsen/logrus"
	"strings"
)

type MockService struct {
}

func (my *MockService) InitAIService() (err error) {
	return
}

func (my *MockService) Translate(content string, src, dst common.Language) (result string, err error) {
	switch dst {
	case common.LanguageChinese:
		return "这是本地模拟智能服务的翻译的结果。", nil
	case common.LanguageEnglish:
		return "This is a mock translation result.", nil
	default:
		log.Warnf("not support translate dst language: %s", dst)
		return "", fmt.Errorf("not support translate dst language: %s", dst)
	}
}

func (my *MockService) ExtractWords(content string) (results []string, err error) {
	results = strings.Split(content, " ")
	return
}
