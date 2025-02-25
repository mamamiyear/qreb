package common

import "strings"

type Language string

/*
	Language mapping
	zh: 中文 Chinese
	en: 英文 English
	ja: 日文 Japanese
	fr: 法文 French
	de: 德文 German
	es: 西班牙文 Spanish
	ru: 俄文 Russian
	ar: 阿拉伯文 Arabic
	pt: 葡萄牙文 Portuguese
	it: 意大利文 Italian
*/

const (
	LanguageEnglish Language = "en"
	LanguageChinese Language = "zh"
)

func GetLanguage(language string) Language {
	lang := strings.ToLower(language)
	switch lang {
	case "en", "english":
		return LanguageEnglish
	case "zh", "chinese":
		return LanguageChinese
	default:
		return LanguageEnglish
	}
}
