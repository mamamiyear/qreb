package ai

import (
	"code.mamaiyear.site/qreb/src/common"
	"encoding/json"
	"fmt"
	"github.com/spf13/viper"
	"testing"
)

func initVolcano() (svc *VolcanoService, err error) {
	svc = &VolcanoService{}
	viper.SetConfigFile("../../qreb.rc.yaml")
	err = viper.ReadInConfig()
	if err != nil {
		return
	}
	err = svc.InitAIService()
	return
}

func TestTranslate(t *testing.T) {
	var err error
	svc, err := initVolcano()
	if err != nil {
		t.Fatal(err)
	}
	result, err := svc.Translate("hello, world", common.LanguageEnglish, common.LanguageChinese)
	if err != nil {
		t.Fatal(err)
	}
	fmt.Println(result)
}

func TestExtractWord(t *testing.T) {
	var err error
	svc, err := initVolcano()
	if err != nil {
		t.Fatal(err)
	}
	content := "There is another realm of our solar system, far beyond the reaches of any spacecraft or telescope we have ever built. So vast, so strange, so deep into the darkness. It is almost impossible to imagine."
	//content := "这是太阳系另一个区域，非常遥远，远到所有的航天器和望远镜都难以企及。"
	words, err := svc.ExtractWords(content)
	if err != nil {
		t.Fatal(err)
	}
	fmt.Printf("%v", words)
}

func TestExplainWord(t *testing.T) {
	var err error
	svc, err := initVolcano()
	if err != nil {
		t.Fatal(err)
	}
	words := []string{"telescope"}
	//content := "这是太阳系另一个区域，非常遥远，远到所有的航天器和望远镜都难以企及。"
	explanations, err := svc.ExplainWords(words)
	if err != nil {
		t.Fatal(err)
	}
	buf, _ := json.Marshal(explanations)
	fmt.Println(string(buf))
}
