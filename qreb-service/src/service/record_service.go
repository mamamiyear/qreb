package service

import (
	"errors"
	"strings"
	"sync"

	"code.mamaiyear.site/qreb/src/ai"
	"code.mamaiyear.site/qreb/src/common"
	"code.mamaiyear.site/qreb/src/dao"
	log "github.com/sirupsen/logrus"
	"gorm.io/gorm"
)

type RecordStatusService struct {
	lock  *sync.Mutex
	retry map[uint]uint
	queue chan uint
}

var service *RecordStatusService

func InitRecordProcessService() {
	service = &RecordStatusService{queue: make(chan uint, 1000), retry: make(map[uint]uint), lock: &sync.Mutex{}}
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
	my.lock.Lock()
	defer my.lock.Lock()
	my.retry[recordID] = 0
	my.queue <- recordID
}

func (my *RecordStatusService) pushRecord(recordID uint, err bool) {
	my.lock.Lock()
	defer my.lock.Lock()
	if !err {
		my.retry[recordID] = 0
		my.queue <- recordID
		return
	}
	if times, found := my.retry[recordID]; found {
		if times >= 2 {
			return
		} else {
			my.retry[recordID] = times + 1
		}
	} else {
		my.retry[recordID] = 0
	}
	my.queue <- recordID
}

func (my *RecordStatusService) clearRecord(recordID uint) {
	my.lock.Lock()
	defer my.lock.Lock()
	delete(my.retry, recordID)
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
				go my.pushRecord(record.ID, true)
			} else {
				log.Warnf("the record(%d) is not foqund", recordID)
			}
			continue
		}

		switch record.Status {
		case dao.RecordStatusNew:
			log.Infof("the record(%d) was created", record.ID)
			err = my.translateRecord(&record)
			if err != nil {
				log.Errorf("translate record(%d) failed: %s", record.ID, err.Error())
				go my.pushRecord(record.ID, true)
				continue
			} else {
				log.Infof("translate the record(%d) successfully", record.ID)
			}
			record.Status = dao.RecordStatusTranslated
			err = record.Save()
			if err != nil {
				log.Warnf("save record trans to status(%s) failed: %s", record.Status, err.Error())
			}
			go my.pushRecord(record.ID, false)
			continue
		case dao.RecordStatusTranslated:
			log.Infof("the record(%d) has been translated", record.ID)
			err = my.separateRecord(&record)
			if err != nil {
				log.Errorf("separate record(%d) failed: %s", record.ID, err.Error())
				go my.pushRecord(record.ID, true)
				continue
			} else {
				log.Infof("separate the record(%d) successfully", record.ID)
			}
			record.Status = dao.RecordStatusSeparated
			err = record.Save()
			if err != nil {
				log.Warnf("save record trans to status(%s) failed: %s", record.Status, err.Error())
			}
			go my.pushRecord(record.ID, false)
			continue
		case dao.RecordStatusDone:
			my.clearRecord(record.ID)
			log.Infof("the record(%d) has been processed done", record.ID)
		default:
			log.Warnf("the status %s of record(%d) is unknown", record.Status, record.ID)
		}
	}
}

func (my *RecordStatusService) translateRecord(record *dao.Record) (err error) {
	aiService := ai.GetService()
	result, err := aiService.Translate(record.Content, common.LanguageEnglish, common.LanguageChinese)
	if err != nil {
		log.Errorf("translate content '%s' failed: %s", record.Content, err.Error())
		return err
	}
	translation := dao.RecordTranslation{}
	translation.RecordID = record.ID
	translation.Language = common.LanguageChinese
	translation.Content = result
	err = translation.Save()
	if err != nil {
		log.Errorf("save translation of content '%s' failed: %s", record.Content, err.Error())
		return err
	}
	return
}

func (my *RecordStatusService) separateRecord(record *dao.Record) (err error) {
	aiService := ai.GetService()
	results, err := aiService.ExtractWords(record.Content)
	if err != nil {
		log.Errorf("extract words of content '%s' failed: %s", record.Content, err.Error())
		return err
	}
	wordIDs := make([]uint, 0)
	for _, word := range results {
		log.Tracef("get a word(%s)", word)
		isExisted := true
		w := dao.Word{}
		err = dao.GetDb().Model(&dao.Word{}).First(&w, "content = ? AND user_id = ?", word, record.UserID).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				w.Content = strings.TrimSpace(word)
				w.Status = dao.WordStatusNew
				w.UserID = record.UserID
				isExisted = false
			} else {
				return err
			}
		}
		err = w.Save()
		if err != nil {
			log.Errorf("save word(%s) failed", w.Content)
			continue
		}
		if !isExisted {
			wordIDs = append(wordIDs, w.ID)
		}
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
