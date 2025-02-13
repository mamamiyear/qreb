package ai

import (
	"code.mamaiyear.site/qreb/src/common"
	"fmt"
	"testing"
)

func TestTranslate(t *testing.T) {
	svc := &VolcanoService{}
	_ = svc.InitAIService()
	result, _ := svc.Translate("hello, world", common.LanguageEnglish, common.LanguageChinese)
	fmt.Println(result)
}
