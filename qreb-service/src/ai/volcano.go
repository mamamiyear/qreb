package ai

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"code.mamaiyear.site/qreb/src/common"

	log "github.com/sirupsen/logrus"
	"github.com/spf13/viper"
	"github.com/volcengine/volc-sdk-golang/base"
	"github.com/volcengine/volcengine-go-sdk/service/arkruntime"
	"github.com/volcengine/volcengine-go-sdk/service/arkruntime/model"
	"github.com/volcengine/volcengine-go-sdk/service/translate20250301"
	"github.com/volcengine/volcengine-go-sdk/volcengine"
	"github.com/volcengine/volcengine-go-sdk/volcengine/credentials"
	"github.com/volcengine/volcengine-go-sdk/volcengine/session"
)

type VolcanoService struct {
	accessKey string
	secretKey string

	translateService *translateService
	doubaoService    *doubaoService
}

type translateService struct{}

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

func (my *VolcanoService) chatExample() (string, error) {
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
	// 从配置文件读取密钥
	accessKey := viper.GetString("ai.volcano.access_key")
	secretKey := viper.GetString("ai.volcano.secret_key")
	region := viper.GetString("ai.volcano.translate.region")
	if region == "" {
		region = base.RegionCnNorth1 // 默认区域
	}

	config := volcengine.NewConfig().
		WithRegion(region).
		WithCredentials(credentials.NewStaticCredentials(accessKey, secretKey, ""))
	sess, err := session.NewSession(config)
	if err != nil {
		log.Errorf("create new session failed: %s", err.Error())
		return
	}
	svc := translate20250301.New(sess)

	langMap := map[common.Language]string{
		common.LanguageEnglish: "en",
		common.LanguageChinese: "zh",
	}

	srcLang := langMap[src]
	dstLang := langMap[dst]

	input := translate20250301.TranslateTextInput{
		SourceLanguage: &srcLang,
		TargetLanguage: &dstLang,
		TextList:       []*string{&content},
	}
	output, err := svc.TranslateText(&input)
	if err != nil {
		log.Errorf("translate text failed: %s", err.Error())
		return "", err
	}
	if output == nil ||
		output.TranslationList == nil ||
		len(output.TranslationList) == 0 ||
		output.TranslationList[0] == nil ||
		output.TranslationList[0].Translation == nil {
		err = fmt.Errorf("translate service return an error result: %v", output)
		log.Error(err.Error())
		return "", err
	}
	return *output.TranslationList[0].Translation, nil
}

func (my *VolcanoService) chat(role string, prompt string) (completion model.ChatCompletionResponse, err error) {
	roleDefinePrompt := fmt.Sprintf("你是一个%s", role)
	req := model.ChatCompletionRequest{
		Model: my.doubaoService.model,
		Messages: []*model.ChatCompletionMessage{
			{
				Role: model.ChatMessageRoleSystem,
				Content: &model.ChatCompletionMessageContent{
					StringValue: volcengine.String(roleDefinePrompt),
				},
			},
			{
				Role: model.ChatMessageRoleUser,
				Content: &model.ChatCompletionMessageContent{
					StringValue: volcengine.String(prompt),
				},
			},
		},
	}
	var client = arkruntime.NewClientWithApiKey(my.doubaoService.modelApiKey)
	var chatContext = context.Background()
	completion, err = client.CreateChatCompletion(chatContext, req)
	for _, choice := range completion.Choices {
		log.Tracef("index:%d, value:%s\n", choice.Index, *choice.Message.Content.StringValue)
	}
	return
}

func (my *VolcanoService) ExtractWords(content string) (results []string, err error) {
	results = make([]string, 0)
	role := "专业的英语老师"
	type chatResult struct {
		ErrorCode int      `json:"error_code"`
		ErrorInfo string   `json:"error_info"`
		Words     []string `json:"words"`
	}
	var genPrompt = func() (result string, err error) {
		template := "你的任务是从给定的英文内容中找出值得记忆的单词，并按照特定的json结构返回结果。\n"
		template = template + "以下是英文内容：\n"
		template = template + "<EnglishContent>\n%s\n</EnglishContent>\n"
		template = template + "1. 英文单词如果是专有名词，首字母请大写；如果是一般词汇，请返回小写，并采用一般时态、语态。\n"
		template = template + "2. 忽略过于简单的小学词汇或初学者词汇，如 I、a、an、is、do 等。\n"
		template = template + "3. 如果无错误，错误码为0，错误信息为空字符串，并给出单词列表放在 words 字段数组中；如果出现错误，例如内容不是英文，请给出非0错误码和错误信息，words 字段为空数组。\n"
		template = template + "输出结果应是严格符合 %s 格式的json字符串，请不要输出其他的注解、注释、说明等内容。"

		schema := chatResult{ErrorCode: 0, ErrorInfo: "", Words: []string{"word1", "word2"}}
		schemaBuf, err := json.Marshal(&schema)

		result = fmt.Sprintf(template, content, string(schemaBuf))
		return
	}

	//template := "请给出下面这段英文中值得记忆的单词，并按照类似 %s 的json结构返回结果。如果内容不是英文，请给出非0错误码和错误信息，words 字段为空数组；如果无错误，错误码为0，错误信息为空字符串，并给出单词列表放在 words 字段数组中。英文内容为：\"%s\""
	//prompt := fmt.Sprintf(template, string(schemaBuf), content)
	prompt, err := genPrompt()
	if err != nil {
		log.Errorf("failed to gen prompt, error: %v", err)
		return
	}
	log.Infof("extract words prompt: %s", prompt)
	resp, err := my.chat(role, prompt)
	if err != nil {
		fmt.Printf("standard chat error: %v\n", err)
		return
	}
	log.Infof("extract words response: %s", *resp.Choices[0].Message.Content.StringValue)
	var chatRsp chatResult
	err = json.Unmarshal([]byte(*resp.Choices[0].Message.Content.StringValue), &chatRsp)
	if chatRsp.ErrorCode != 0 {
		err = fmt.Errorf("doubao chat a error rsp:[%d]%s", chatRsp.ErrorCode, chatRsp.ErrorInfo)
		return
	}
	results = chatRsp.Words
	return
}

func (my *VolcanoService) ExplainWords(words []string) (results map[string][]*WordExplanationResult, err error) {
	results = make(map[string][]*WordExplanationResult)
	role := "专业的英语老师"
	type wordExplanation struct {
		Class        string            `json:"class"`
		Explanation  string            `json:"explanation"`
		Translations map[string]string `json:"translations"`
	}
	type explainWordsExpectOutput struct {
		ErrorCode int                           `json:"error_code"`
		ErrorInfo string                        `json:"error_info"`
		Words     map[string][]*wordExplanation `json:"words"`
	}
	var genPrompt = func() (result string, err error) {
		template := "你的任务是将给定的英文单词按照词性进行解释和翻译，并以json结构返回结果。\n"
		template = template + "以下是需要处理的英文单词：\n"
		template = template + "%s\n"
		template = template + "请按照以下步骤完成任务：\n"
		template = template + "1. 对每个英文单词进行词性分析，判断其属于名词、动词、形容词、副词等常见词性。\n"
		template = template + "2. 为每个单词的每个词性提供准确的中文翻译。\n"
		template = template + "3. 为每个单词的每个词性提供简单且清晰的英文解释，说明其基本含义和用法。\n"
		template = template + "4. json对象包含两个错误码和错误信息的键，在出现错误时填写，还包含一个键，其值为一个map，存放正确处理后的结果。\n"
		template = template + "5. 将每个单词的词性、中文翻译和英文解释整理成一个json对象放入上述的map，单词作为键，其值为另一个包含\"词性\"、\"中文翻译\"和\"英文解释\"的json对象。\n"
		template = template + "例如，对于输入 \"apple\"，输出的json结构应该如下：\n"
		template = template + "%s\n"
		template = template + "输出结果应是严格符合 json 格式，不要附加其他标注、注释或解释。"
		wordList := "<words>\n%s<words>"
		wordItem := "<word>%s</word>\n"
		wordItems := make([]string, 0)
		for _, word := range words {
			wordItems = append(wordItems, fmt.Sprintf(wordItem, word))
		}
		wordList = fmt.Sprintf(wordList, strings.Join(wordItems, ""))
		schema := explainWordsExpectOutput{
			ErrorCode: 0,
			ErrorInfo: "",
			Words:     make(map[string][]*wordExplanation),
		}
		schema.Words["apple"] = make([]*wordExplanation, 0)
		schema.Words["apple"] = append(schema.Words["apple"], &wordExplanation{
			Class:        "n.",
			Explanation:  "A round fruit with red, green, or yellow skin and a white inside.",
			Translations: map[string]string{"zh": "苹果"},
		})
		schemaBuf, err := json.MarshalIndent(&schema, "", "  ")
		if err != nil {
			return "", err
		}
		result = fmt.Sprintf(template, wordList, string(schemaBuf))
		return
	}
	prompt, err := genPrompt()
	if err != nil {
		log.Errorf("failed to gen prompt, error: %v", err)
		return
	}
	log.Infof("explain words prompt: %s", prompt)
	resp, err := my.chat(role, prompt)
	if err != nil {
		fmt.Printf("standard chat error: %v\n", err)
		return
	}
	log.Infof("explain words response: %s", *resp.Choices[0].Message.Content.StringValue)
	var chatRsp explainWordsExpectOutput
	err = json.Unmarshal([]byte(*resp.Choices[0].Message.Content.StringValue), &chatRsp)
	if err != nil {

	}
	if chatRsp.ErrorCode != 0 {
		err = fmt.Errorf("doubao chat a error rsp:[%d]%s", chatRsp.ErrorCode, chatRsp.ErrorInfo)
		return
	}
	for word, exps := range chatRsp.Words {
		results[word] = make([]*WordExplanationResult, 0)
		for _, exp := range exps {
			expRes := WordExplanationResult{
				Class:        exp.Class,
				Explanation:  exp.Explanation,
				Translations: make([]*WordTranslationResult, 0),
			}
			for lang, trans := range exp.Translations {
				expRes.Translations = append(expRes.Translations, &WordTranslationResult{
					Content:  trans,
					Language: common.GetLanguage(lang),
				})
			}
			results[word] = append(results[word], &expRes)
		}
	}
	return
}
