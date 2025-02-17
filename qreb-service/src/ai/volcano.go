package ai

import (
	"code.byted.org/lang/gg/gslice"
	"code.mamaiyear.site/qreb/src/common"
	"context"
	"encoding/json"
	"fmt"
	log "github.com/sirupsen/logrus"
	"github.com/spf13/viper"
	"github.com/volcengine/volc-sdk-golang/base"
	"github.com/volcengine/volcengine-go-sdk/service/arkruntime"
	"github.com/volcengine/volcengine-go-sdk/service/arkruntime/model"
	"github.com/volcengine/volcengine-go-sdk/volcengine"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

type VolcanoService struct {
	accessKey string
	secretKey string

	translateService *translateService
	doubaoService    *doubaoService
}

type translateService struct {
	serviceVersion string
	serviceInfo    *base.ServiceInfo
	apiInfoList    map[string]*base.ApiInfo
}

type doubaoService struct {
	model       string
	modelApiKey string
	client      *arkruntime.Client
}

func (my *VolcanoService) InitAIService() (err error) {
	// 初始化公共密钥
	my.accessKey = viper.GetString("ai.volcano.access_key")
	if my.accessKey == "" {
		return fmt.Errorf("volcano access_key is empty")
	}

	my.secretKey = viper.GetString("ai.volcano.secret_key")
	if my.secretKey == "" {
		return fmt.Errorf("volcano secret_key is empty")
	}

	// 初始化翻译服务
	my.translateService = &translateService{}
	my.translateService.serviceVersion = viper.GetString("ai.volcano.translate.service_version")
	if my.translateService.serviceVersion == "" {
		return fmt.Errorf("volcano translate service_version is empty")
	}

	timeout := viper.GetInt("ai.volcano.translate.timeout")
	if timeout <= 0 {
		timeout = 5 // 默认5秒
	}

	host := viper.GetString("ai.volcano.translate.host")
	if host == "" {
		host = "translate.volcengineapi.com" // 默认域名
	}

	region := viper.GetString("ai.volcano.translate.region")
	if region == "" {
		region = base.RegionCnNorth1 // 默认区域
	}

	my.translateService.serviceInfo = &base.ServiceInfo{
		Timeout: time.Duration(timeout) * time.Second,
		Host:    host,
		Header: http.Header{
			"Accept": []string{"application/json"},
		},
		Credentials: base.Credentials{
			Region:  region,
			Service: "translate",
		},
	}

	my.translateService.apiInfoList = map[string]*base.ApiInfo{
		"TranslateText": {
			Method: http.MethodPost,
			Path:   "/",
			Query: url.Values{
				"Action":  []string{"TranslateText"},
				"Version": []string{my.translateService.serviceVersion},
			},
		},
	}

	// 初始化豆包服务
	my.doubaoService = &doubaoService{}
	my.doubaoService.modelApiKey = viper.GetString("ai.volcano.doubao.model_api_key")
	if my.doubaoService.modelApiKey == "" {
		return fmt.Errorf("volcano doubao model_api_key is empty")
	}

	my.doubaoService.model = viper.GetString("ai.volcano.doubao.model")
	if my.doubaoService.model == "" {
		return fmt.Errorf("volcano doubao model is empty")
	}

	my.doubaoService.client = arkruntime.NewClientWithApiKey(my.doubaoService.modelApiKey)

	return nil
}

func (my *VolcanoService) ChatWithAIModel(content string, src, dst common.Language) (string, error) {
	var client = arkruntime.NewClientWithApiKey("fff0b009-78a5-4d58-ad0e-a5ca284df7b5")
	ctx := context.Background()
	fmt.Println("----- standard request -----")
	req := model.ChatCompletionRequest{
		Model: "ep-20241202211234-mcsrx",
		Messages: []*model.ChatCompletionMessage{
			{
				Role: model.ChatMessageRoleSystem,
				Content: &model.ChatCompletionMessageContent{
					StringValue: volcengine.String("你是豆包，现在是一名英语教师和翻译，具备丰富的英语教学和中英翻译经验"),
				},
			},
			{
				Role: model.ChatMessageRoleUser,
				Content: &model.ChatCompletionMessageContent{
					StringValue: volcengine.String("请把这个段落翻译成中文: In the realm of literature, post - modernism emerged as a significant movement in the mid - 20th century. It challenged the traditional notions of narrative structure, character development, and the very concept of a single, objective truth. Post - modernist authors often employed metafiction, a technique where the story self - consciously draws attention to its own fictional nature."),
				},
			},
		},
	}

	resp, err := client.CreateChatCompletion(ctx, req)
	if err != nil {
		fmt.Printf("standard chat error: %v\n", err)
		return "", nil
	}
	fmt.Println(*resp.Choices[0].Message.Content.StringValue)
	return "", nil
}

func (my *VolcanoService) Translate(content string, src, dst common.Language) (result string, err error) {
	type TranslationServiceReq struct {
		SourceLanguage string   `json:"SourceLanguage"`
		TargetLanguage string   `json:"TargetLanguage"`
		TextList       []string `json:"TextList"`
	}
	type TranslationServiceRsp struct {
		TranslationList []struct {
			Translation            string  `json:"Translation"`
			DetectedSourceLanguage string  `json:"DetectedSourceLanguage"`
			Extra                  *string `json:"Extra,omitempty"`
		} `json:"TranslationList"`
		ResponseMetaData struct {
			RequestId string `json:"RequestId"`
			Action    string `json:"Action"`
			Version   string `json:"Version"`
			Service   string `json:"Service"`
			Region    string `json:"Region"`
		} `json:"ResponseMetaData"`
	}
	client := base.NewClient(my.translateService.serviceInfo, my.translateService.apiInfoList)

	// 从配置文件读取密钥
	accessKey := viper.GetString("ai.volcano.access_key")
	secretKey := viper.GetString("ai.volcano.secret_key")

	client.SetAccessKey(accessKey)
	client.SetSecretKey(secretKey)

	langMap := map[common.Language]string{
		common.LanguageEnglish: "en",
		common.LanguageChinese: "zh",
	}

	req := TranslationServiceReq{
		SourceLanguage: langMap[src],
		TargetLanguage: langMap[dst],
		TextList:       []string{content},
	}
	rsp := TranslationServiceRsp{}
	body, _ := json.Marshal(req)

	resp, code, err := client.Json("TranslateText", nil, string(body))
	if err != nil {
		err = fmt.Errorf("translate by volcano failed: %s", err.Error())
		log.Error(err.Error())
		return
	}
	/*
		resp example:
			{
			  "TranslationList": [
				{
				  "Translation": "你好，世界",
				  "DetectedSourceLanguage": "",
				  "Extra": null
				}
			  ],
			  "ResponseMetadata": {
				"RequestId": "202502081703154F1351CDCE161F800D43",
				"Action": "TranslateText",
				"Version": "2020-06-01",
				"Service": "translate",
				"Region": "cn-north-1"
			  },
			  "ResponseMetaData": {
				"RequestId": "202502081703154F1351CDCE161F800D43",
				"Action": "TranslateText",
				"Version": "2020-06-01",
				"Service": "translate",
				"Region": "cn-north-1"
			  }
			}
	*/
	log.Infof("resp: %s, code: %d", string(resp), code)
	err = json.Unmarshal(resp, &rsp)
	if err != nil {
		err = fmt.Errorf("translate by volcano response(%s) structure is illegal: %s", string(resp), err.Error())
		log.Error(err.Error())
		return
	}
	result = rsp.TranslationList[0].Translation
	return
}

func (my *VolcanoService) ExtractWords(content string) (results []string, err error) {
	// 编译正则表达式，匹配一个或多个非字母字符
	re := regexp.MustCompile(`[^a-zA-Z]+`)
	// 使用正则表达式分割字符串
	parts := gslice.Map(re.Split(content, -1), func(f string) string {
		return strings.ToLower(f)
	})
	results = gslice.Uniq(parts)
	results = gslice.Filter(results, func(s string) bool {
		return len(s) > 1
	})
	return results, nil
}
