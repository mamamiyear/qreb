package service

import (
	"errors"

	"code.mamaiyear.site/qreb/src/ai"
	"code.mamaiyear.site/qreb/src/common"
	"code.mamaiyear.site/qreb/src/dao"
	log "github.com/sirupsen/logrus"
	"gorm.io/gorm"
)

type RecordStatusService struct {
	queue chan uint
}

var service *RecordStatusService

func InitRecordProcessService() {
	service = &RecordStatusService{queue: make(chan uint, 1000)}
	records := make([]*dao.Record, 0)
	log.Info("record process service init successfully")
	go service.pollNewRecord()
	dao.GetDb().Model(&dao.Record{}).Where("status<>?", dao.RecordStatusDone).Find(&records)
	for _, record := range records {
		service.queue <- record.ID
	}
	log.Info("record process background task init successfully")
}

func GetRecordProcessService() *RecordStatusService {
	return service
}

func (my *RecordStatusService) PushRecord(recordID uint) {
	service.queue <- recordID
}

func (my *RecordStatusService) pollNewRecord() {
	var err error
	for recordID := range my.queue {
		record := dao.Record{}
		record.ID = recordID
		err = record.Load()
		if err != nil {
			if !errors.Is(err, gorm.ErrRecordNotFound) {
				log.Warnf("load record(%d) failed: %s, will retry", recordID, err.Error())
				go func(id uint) {
					my.queue <- id
				}(record.ID)
			} else {
				log.Warnf("the record(%d) is not found", recordID)
			}
			continue
		}

		switch record.Status {
		case dao.RecordStatusNew:
			log.Infof("the record(%d) was created", record.ID)
			err = my.translateRecord(&record)
			if err != nil {
				log.Errorf("translate record(%d) failed: %s", record.ID, err.Error())
			} else {
				log.Infof("translate the record(%d) successfully", record.ID)
			}
			record.Status = dao.RecordStatusTranslated
			err = record.Save()
			if err != nil {
				log.Warnf("save record trans to status(%s) failed: %s", record.Status, err.Error())
			}
			go func(id uint) {
				my.queue <- id
			}(record.ID)
		case dao.RecordStatusTranslated:
			log.Infof("the record(%d) has been translated", record.ID)
			err = my.separateRecord(&record)
			if err != nil {
				log.Errorf("separate record(%d) failed: %s", record.ID, err.Error())
			} else {
				log.Infof("separate the record(%d) successfully", record.ID)
			}
			record.Status = dao.RecordStatusSeparated
			err = record.Save()
			if err != nil {
				log.Warnf("save record trans to status(%s) failed: %s", record.Status, err.Error())
			}
			go func(id uint) {
				my.queue <- id
			}(record.ID)
		case dao.RecordStatusDone:
			log.Infof("the record(%d) has been processed done", record.ID)
		default:
			log.Warnf("the status %s of record(%d) is unknown", record.Status, record.ID)
		}
	}
}

func (my *RecordStatusService) translateRecord(record *dao.Record) (err error) {
	aiService := ai.GetService()
	result, _ := aiService.Translate(record.Content, common.LanguageEnglish, common.LanguageChinese)
	translation := dao.RecordTranslation{}
	translation.RecordID = record.ID
	translation.Language = common.LanguageChinese
	translation.Content = result
	err = translation.Save()
	if err != nil {
		return err
	}
	return
}

func (my *RecordStatusService) separateRecord(record *dao.Record) (err error) {
	aiService := ai.GetService()
	results, _ := aiService.ExtractWords(record.Content)
	wordIDs := make([]uint, 0)
	for _, word := range results {
		log.Tracef("get a word(%s)", word)
		w := dao.Word{}
		err = dao.GetDb().Model(&dao.Word{}).First(&w, "content = ? AND user_id = ?", word, record.UserID).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				w.Content = word
				w.Status = dao.WordStatusNew
				w.UserID = record.UserID
				// w.RelatedRecords = make([]uint, 0)
			} else {
				return err
			}
		}
		// w.RelatedRecords = append(w.RelatedRecords, record.ID)
		// w.RelatedRecords = gslice.Uniq(w.RelatedRecords)
		err = w.Save()
		if err != nil {
			log.Errorf("save word(%s) failed", w.Content)
			continue
		}
		wordIDs = append(wordIDs, w.ID)
		relation := dao.WordRecordRelation{
			WordID:   w.ID,
			RecordID: record.ID,
		}
		err = relation.Save()
		if err != nil {
			log.Errorf("save word record relation failed: %s", err.Error())
			continue
		}
	}
	GetWordProcessService().PushWords(wordIDs)
	return nil
}
