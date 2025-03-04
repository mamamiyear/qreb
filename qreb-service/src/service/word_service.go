package service

import (
	"code.mamaiyear.site/qreb/src/ai"
	"code.mamaiyear.site/qreb/src/dao"
	"errors"
	"fmt"
	log "github.com/sirupsen/logrus"
	"gorm.io/gorm"
)

type WordService struct {
	queue                chan []uint
	checkNoRelationQueue chan []uint
}

var wordService *WordService

func InitWordProcessService() {
	wordService = &WordService{
		queue:                make(chan []uint, 4096),
		checkNoRelationQueue: make(chan []uint, 4096),
	}
	log.Info("record process service init successfully")

	go wordService.pollWord()
	go wordService.deleteNoRelationWords()

	checkWordsIDs := make([]uint, 0)
	dao.GetDb().Model(&dao.Word{}).Select("id").
		Find(&checkWordsIDs, "id NOT IN (?)", dao.GetDb().Table("word_record_relations").Select("word_id"))
	if len(checkWordsIDs) > 0 {
		wordService.PushCheckNoRelationWords(checkWordsIDs)
	}

	wordIDs := make([]uint, 0)
	dao.GetDb().Model(&dao.Word{}).Select("id").Find(&wordIDs, "status<>?", dao.WordStatusDone)
	if len(wordIDs) > 0 {
		wordService.queue <- wordIDs
	}

	log.Info("record process background task init successfully")
}

func GetWordProcessService() *WordService {
	return wordService
}

func (my *WordService) PushWords(words []uint) {
	my.queue <- words
}

func (my *WordService) PushCheckNoRelationWords(words []uint) {
	my.checkNoRelationQueue <- words
}

func (my *WordService) pollWord() {
	var err error
	for wordIDs := range my.queue {
		statusMap := make(map[dao.WordStatus][]*dao.Word)
		errWordIDs := make([]uint, 0)
		for _, wordID := range wordIDs {
			// 查询word记录
			var word dao.Word
			result := dao.GetDb().Where("id = ?", wordID).First(&word)
			if result.Error != nil {
				if !errors.Is(err, gorm.ErrRecordNotFound) {
					log.Errorf("failed to query word record, ID: %d, error: %v", wordID, result.Error)
					errWordIDs = append(errWordIDs, wordID)
				} else {
					log.Warnf("the word(%d) is not found", wordID)
				}
				continue
			}
			if statusMap[word.Status] == nil {
				statusMap[word.Status] = make([]*dao.Word, 0)
			}
			statusMap[word.Status] = append(statusMap[word.Status], &word)
		}

		for status, words := range statusMap {
			// 处理状态流转
			switch status {
			case dao.WordStatusNew: // 待处理状态
				batchErrs := my.batchExplainWords(words)
				for wordID, oneErr := range batchErrs {
					log.Errorf("failed to explain word(%d), error: %v", wordID, oneErr)
					errWordIDs = append(errWordIDs, wordID)
				}
			case dao.WordStatusDone: // 已完成状态
				log.Infof("word(%v) processing completed.", wordIDs)
			default:
				log.Errorf("unknown word status: %s, IDs: %v", status, wordIDs)
			}
		}
		if len(errWordIDs) > 0 {
			go func(ids []uint) {
				my.queue <- ids
			}(errWordIDs)
		}
	}
}

func (my *WordService) batchExplainWords(words []*dao.Word) (result map[uint]error) {
	var err error
	result = make(map[uint]error)
	var aiResult map[string][]*ai.WordExplanationResult
	wordContents := make([]string, 0)
	for _, word := range words {
		wordContents = append(wordContents, word.Content)
	}
	aiResult, err = ai.GetService().ExplainWords(wordContents)
	if err != nil {
		for _, word := range words {
			result[word.ID] = err
		}
		return
	}
	for _, word := range words {
		exps, found := aiResult[word.Content]
		if !found {
			err = fmt.Errorf("not found the word(%d) explanation", word.ID)
			log.Errorf("failed to explain word(%s).", word.Content)
			result[word.ID] = err
		}
		err = dao.GetDb().Transaction(func(tx *gorm.DB) error {
			translations := make([]*dao.WordTranslation, 0)
			for _, exp := range exps {
				var wordExp = dao.WordExplanation{
					WordId:      word.ID,
					Class:       dao.GetWordShortClass(exp.Class),
					Explanation: exp.Explanation,
				}
				err = tx.Create(&wordExp).Error
				if err != nil {
					log.Errorf("failed to save word explanation, error: %v", err)
					return err
				}
				log.Tracef("save explanation(%d) for word(%d:%s) successfully", wordExp.ID, word.ID, word.Content)
				for _, trans := range exp.Translations {
					var wordTrans = dao.WordTranslation{
						WordExplanationId: wordExp.ID,
						Language:          trans.Language,
						Content:           trans.Content,
					}
					translations = append(translations, &wordTrans)
				}
			}
			err = tx.Model(&dao.WordTranslation{}).Create(translations).Error
			if err != nil {
				log.Errorf("failed to save word translations, error: %v", err)
				return err
			}
			word.Status = dao.WordStatusExplained
			err = tx.Save(word).Error
			if err != nil {
				log.Errorf("failed to save word(%d), error: %v", word.ID, err)
				return err
			}
			log.Tracef("save word(%d:%s) status '%s' successfully", word.ID, word.Content, word.Status)
			return nil
		})
		if err != nil {
			log.Errorf("save word(%d) explanaitons and translations and status failed: %v", word.ID, err)
			result[word.ID] = err
		}
	}
	return
}

func (my *WordService) deleteNoRelationWords() {
	var err error
	for wordIDs := range my.checkNoRelationQueue {
		failedWords := make([]uint, 0)
		for _, wordID := range wordIDs {
			// 检查 relation 表里还有没有这个单词的关联记录，如果没有删除它
			var count int64
			result := dao.GetDb().Model(&dao.WordRecordRelation{}).Where("word_id = ?", wordID).Count(&count)
			if result.Error != nil {
				log.Errorf("failed to query word record relation count, ID: %d, error: %v", wordID, result.Error)
				failedWords = append(failedWords, wordID)
				continue
			}
			if count == 0 {
				var word dao.Word
				word.ID = wordID
				err = word.Erase()
				if err != nil {
					log.Errorf("failed to delete word(%d), error: %v", wordID, err)
					failedWords = append(failedWords, wordID)
					continue
				}
			}
		}
		if len(failedWords) > 0 {
			go func(ids []uint) {
				my.checkNoRelationQueue <- ids
			}(failedWords)
		}
	}
}
