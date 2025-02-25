package ai

import (
	"code.byted.org/lang/gg/gslice"
	"code.mamaiyear.site/qreb/src/common"
	"fmt"
	log "github.com/sirupsen/logrus"
	"regexp"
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
	// 编译正则表达式，匹配一个或多个非字母字符
	re := regexp.MustCompile(`[^a-zA-Z]+`)
	// 使用正则表达式分割字符串
	results = gslice.Map(re.Split(content, -1), func(f string) string { return strings.ToLower(f) })
	results = gslice.Uniq(results)
	results = gslice.Filter(results, func(s string) bool { return len(s) > 1 })
	return
}

func (my *MockService) ExplainWords(words []string) (results map[string][]*WordExplanationResult, err error) {
	results = make(map[string][]*WordExplanationResult)
	return
}
