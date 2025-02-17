package dao

import (
	"code.mamaiyear.site/qreb/src/common"
	"encoding/json"
	"gorm.io/gorm"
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
)

type WordStatus string

const (
	WordStatusNew  WordStatus = "new"
	WordStatusDone WordStatus = "done"
)

type Word struct {
	Dao[Word]

	Content string     `gorm:"column:content;index"`
	Status  WordStatus `gorm:"column:status"`
	UserId  uint       `json:"user_id;index"`

	RelatedRecordsStr string `gorm:"column:related_records;type:varchar(65535)"`
	RelatedRecords    []uint `gorm:"-"`

	ExplanationsStr string             `gorm:"column:explanations;type:mediumtext"`
	Explanations    []*WordExplanation `gorm:"-"`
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
	if my.Explanations == nil {
		my.Explanations = make([]*WordExplanation, 0)
	}
	buf, err = json.Marshal(my.Explanations)
	if err != nil {
		return err
	}
	my.ExplanationsStr = string(buf)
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
	my.Explanations = make([]*WordExplanation, 0)
	if len(my.ExplanationsStr) != 0 {
		err = json.Unmarshal([]byte(my.ExplanationsStr), &my.Explanations)
		if err != nil {
			return err
		}
	}
	return nil
}

type WordDetail struct {
	WordExplanationsStr string             `gorm:"column:word_explanations"`
	WordExplanations    []*WordExplanation `gorm:"-"`

	//RelatedWordsStr     string    `gorm:"column:related_words;type:varchar(65535)"`
	//RelatedWords        []uint    `gorm:"-"`
	//RelatedPhrasesStr   string    `gorm:"column:related_phrases;type:varchar(65535)"`
	//RelatedPhrases      []uint    `gorm:"-"`
	//RelatedSentencesStr string    `gorm:"column:related_sentences;type:varchar(65535)"`
	//RelatedSentences    []uint    `gorm:"-"`
}

type WordExplanation struct {
	Class       WordClass                  `json:"class"`
	Translation map[common.Language]string `json:"translation"`
}
