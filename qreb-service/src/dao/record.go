package dao

import "code.mamaiyear.site/qreb/src/common"

type RecordStatus string

const (
	RecordStatusNew        RecordStatus = "new"
	RecordStatusTranslated RecordStatus = "translated"
	RecordStatusSeparated  RecordStatus = "separated"
	RecordStatusDone       RecordStatus = "done"
)

type Record struct {
	Dao[Record]
	Content string       `gorm:"column:content;type:longtext"`
	UserID  uint         `gorm:"column:user_id;index"`
	Status  RecordStatus `gorm:"column:status"`
}

type RecordTranslation struct {
	Dao[RecordTranslation]
	RecordID uint            `gorm:"column:record_id;index"`
	Language common.Language `gorm:"column:language"`
	Content  string          `gorm:"column:content;type:longtext"`
}
