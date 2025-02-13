package service

import (
	"code.mamaiyear.site/qreb/src/ai"
	"code.mamaiyear.site/qreb/src/common"
	"code.mamaiyear.site/qreb/src/dao"
	"errors"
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
	dao.GetDb().Model(&dao.Record{}).Where("status=?", dao.RecordStatusNew).Find(&records)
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
				my.queue <- recordID
			} else {
				log.Warnf("the record(%d) is not found", recordID)
			}
			continue
		}

		switch record.Status {
		case dao.RecordStatusNew:
			err = my.recordNewToTranslated(&record)
			if err != nil {
				log.Errorf("the record(%d) from new to translated failed: %s", record.ID, err.Error())
			} else {
				log.Info("the record(%d) from new to translated done", record.ID)
			}
		case dao.RecordStatusTranslated:
			log.Infof("the record(%d) has been translated", record.ID)
		default:
			log.Warnf("the status %s of record(%d) is unknown", record.Status, record.ID)
		}
	}
}

func (my *RecordStatusService) recordNewToTranslated(record *dao.Record) (err error) {
	aiService := ai.GetAiService()
	result, _ := aiService.Translate(record.Content, common.LanguageEnglish, common.LanguageChinese)

	translation := dao.RecordTranslation{}
	translation.RecordID = record.ID
	translation.Language = common.LanguageChinese
	translation.Content = result
	err = translation.Save()
	if err != nil {
		return err
	}

	record.Status = dao.RecordStatusTranslated
	err = record.Save()
	if err != nil {
		return err
	}

	my.queue <- record.ID
	return
}
