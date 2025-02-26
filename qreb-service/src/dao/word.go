package dao

import (
	"code.mamaiyear.site/qreb/src/common"
	"encoding/json"
	"gorm.io/gorm"
	"strings"
)

type WordClass string

const (
	Noun         WordClass = "n."    // 名词
	Verb         WordClass = "v."    // 动词
	Adjective    WordClass = "adj."  // 形容词
	Adverb       WordClass = "adv."  // 副词
	Pronoun      WordClass = "pron." // 代词
	PrePosition  WordClass = "prep." // 介词
	Conjunction  WordClass = "conj." // 连词
	Numeral      WordClass = "num."  // 数词
	Article      WordClass = "art."  // 冠词
	Interjection WordClass = "int."  // 感叹词
	Determiner   WordClass = "det."

	Illegal WordClass = ""
)

func GetWordShortClass(class string) WordClass {
	class = strings.ToLower(class)
	switch class {
	case "noun", "n.", "s.":
		return Noun
	case "verb", "v.":
		return Verb
	case "adjective", "adj.", "a.":
		return Adjective
	case "adverb", "adv.", "d.":
		return Adverb
	case "pronoun", "pron.":
		return Pronoun
	case "preposition", "prep.":
		return PrePosition
	case "conjunction", "conj.":
		return Conjunction
	case "numeral", "num.":
		return Numeral
	case "article", "art.":
		return Article
	case "interjection", "int.":
		return Interjection
	case "determiner", "det.":
		return Determiner
	default:
		return Illegal
	}
}

type WordStatus string

const (
	WordStatusNew       WordStatus = "new"
	WordStatusExplained WordStatus = "explained"

	WordStatusDone = WordStatusExplained
)

type Word struct {
	Dao[Word]

	Content string     `gorm:"column:content;index"`
	Status  WordStatus `gorm:"column:status"`
	UserId  uint       `json:"user_id;index"`

	RelatedRecordsStr string `gorm:"column:related_records;type:text"`
	RelatedRecords    []uint `gorm:"-"`
}

type WordExplanation struct {
	Dao[Word]
	WordId      uint      `gorm:"column:word_id"`
	Class       WordClass `gorm:"column:class"`
	Explanation string    `gorm:"column:explanation"`
}

type WordTranslation struct {
	Dao[Word]
	WordExplanationId uint            `gorm:"column:word_explanation_id"`
	Language          common.Language `gorm:"column:language"`
	Content           string          `gorm:"column:content;type:longtext"`
}

func (my *Word) BeforeCreate(tx *gorm.DB) (err error) {
	return my.Serialize()
}

func (my *Word) BeforeUpdate(tx *gorm.DB) (err error) {
	return my.Serialize()
}

func (my *Word) BeforeSave(tx *gorm.DB) (err error) {
	return my.Serialize()
}

func (my *Word) AfterFind(tx *gorm.DB) (err error) {
	return my.Deserialize()
}

func (my *Word) Serialize() (err error) {
	var buf []byte
	if my.RelatedRecords == nil {
		my.RelatedRecords = make([]uint, 0)
	}
	buf, err = json.Marshal(my.RelatedRecords)
	if err != nil {
		return err
	}
	my.RelatedRecordsStr = string(buf)
	return
}

func (my *Word) Deserialize() (err error) {
	my.RelatedRecords = make([]uint, 0)
	if len(my.RelatedRecordsStr) != 0 {
		err = json.Unmarshal([]byte(my.RelatedRecordsStr), &my.RelatedRecords)
		if err != nil {
			return err
		}
	}
	return nil
}
