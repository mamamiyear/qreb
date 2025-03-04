package dao

import (
	"context"
	"fmt"
	"reflect"
	"time"
	"unsafe"

	log "github.com/sirupsen/logrus"
	"github.com/spf13/viper"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var db *gorm.DB

type Dao[T interface{}] struct {
	gorm.Model
}

func GetDb() *gorm.DB {
	return db
}

type GormLoggerMiddleware struct {
	Logger *log.Logger
}

// LogMode 设置日志级别
func (l *GormLoggerMiddleware) LogMode(level logger.LogLevel) logger.Interface {
	switch level {
	case logger.Silent:
		l.Logger.SetLevel(log.FatalLevel)
	case logger.Error:
		l.Logger.SetLevel(log.ErrorLevel)
	case logger.Warn:
		l.Logger.SetLevel(log.WarnLevel)
	case logger.Info:
		l.Logger.SetLevel(log.InfoLevel)
	}
	return l
}

// Info 记录信息级别的日志
func (l *GormLoggerMiddleware) Info(ctx context.Context, msg string, data ...interface{}) {
	l.Logger.WithContext(ctx).Infof(msg, data...)
}

// Warn 记录警告级别的日志
func (l *GormLoggerMiddleware) Warn(ctx context.Context, msg string, data ...interface{}) {
	l.Logger.WithContext(ctx).Warnf(msg, data...)
}

// Error 记录错误级别的日志
func (l *GormLoggerMiddleware) Error(ctx context.Context, msg string, data ...interface{}) {
	l.Logger.WithContext(ctx).Errorf(msg, data...)
}

// Trace 记录详细的 SQL 执行信息
func (l *GormLoggerMiddleware) Trace(ctx context.Context, begin time.Time, fc func() (string, int64), err error) {
	sql, rows := fc()
	elapsed := time.Since(begin)

	fields := log.Fields{
		"elapsed": elapsed,
		"rows":    rows,
		"sql":     sql,
	}

	if err != nil {
		l.Logger.WithContext(ctx).WithFields(fields).WithError(err).Error("SQL execution error")
	} else {
		l.Logger.WithContext(ctx).WithFields(fields).Trace("SQL executed successfully")
	}
}

func InitDatabase() error {
	var err error

	if db != nil {
		return nil
	}

	driver := viper.GetString("database.driver")
	if driver == "" {
		driver = "mysql" // 默认使用 mysql
	}

	host := viper.GetString("database.host")
	if host == "" {
		host = "127.0.0.1"
	}

	port := viper.GetInt("database.port")
	if port <= 0 {
		port = 3306
	}

	username := viper.GetString("database.username")
	if username == "" {
		username = "root"
	}

	password := viper.GetString("database.password")
	if password == "" {
		password = "123456"
	}

	dbName := viper.GetString("database.db_name")
	if dbName == "" {
		dbName = "qreb"
	}

	charset := viper.GetString("database.charset")
	if charset == "" {
		charset = "utf8mb4"
	}

	parseTime := viper.GetBool("database.parse_time")
	loc := viper.GetString("database.loc")
	if loc == "" {
		loc = "Local"
	}

	// 构建 DSN
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%d)/%s?charset=%s&parseTime=%t&loc=%s",
		username,
		password,
		host,
		port,
		dbName,
		charset,
		parseTime,
		loc,
	)

	// 连接数据库
	db, err = gorm.Open(mysql.Open(dsn), &gorm.Config{
		Logger: &GormLoggerMiddleware{Logger: log.StandardLogger()},
	})
	if err != nil {
		log.Errorf("connect database failed: %s", err.Error())
		return err
	}

	// 获取通用数据库对象 sql.DB
	sqlDB, err := db.DB()
	if err != nil {
		log.Errorf("get sql.DB failed: %s", err.Error())
		return err
	}

	// 设置连接池参数
	maxIdleConns := viper.GetInt("database.max_idle_conns")
	if maxIdleConns <= 0 {
		maxIdleConns = 10
	}
	sqlDB.SetMaxIdleConns(maxIdleConns)

	maxOpenConns := viper.GetInt("database.max_open_conns")
	if maxOpenConns <= 0 {
		maxOpenConns = 100
	}
	sqlDB.SetMaxOpenConns(maxOpenConns)

	connMaxLifetime := viper.GetInt("database.conn_max_lifetime")
	if connMaxLifetime <= 0 {
		connMaxLifetime = 3600 // 默认1小时
	}
	sqlDB.SetConnMaxLifetime(time.Duration(connMaxLifetime) * time.Second)

	// 自动创建、变配、迁移表
	err = db.AutoMigrate(
		&User{},
		&Record{},
		&RecordTranslation{},
		&Word{},
		&WordExplanation{},
		&WordTranslation{},
		&WordRecordRelation{},
	)
	if err != nil {
		log.Errorf("auto migrate tables failed: %s", err.Error())
		return err
	}

	return nil
}

func (my *Dao[T]) innerLoad() {
	_ = my.Save()
	_ = my.Load()
	_ = my.Erase()
}

func (my *Dao[T]) Save() (err error) {
	realPointer := (*T)(unsafe.Pointer(my))
	log.Tracef("convert successfully, type: %s", reflect.TypeOf(realPointer))
	if my.ID > 0 {
		err = db.Save(realPointer).Error
	} else {
		err = db.Create(realPointer).Error
	}
	return err
}

func (my *Dao[T]) Load() (err error) {
	if my.ID == 0 {
		log.Warn("try to load a dao but id is 0")
		err = fmt.Errorf("load a dao must specific its ID")
		return err
	}
	realPointer := (*T)(unsafe.Pointer(my))
	log.Tracef("convert successfully, type: %s", reflect.TypeOf(realPointer))
	err = db.First(realPointer).Error
	return err
}

func (my *Dao[T]) Erase() (err error) {
	if my.ID == 0 {
		log.Warn("try to delete a dao but id is 0")
		err = fmt.Errorf("delete a dao must specific its ID")
		return err
	}
	realPointer := (*T)(unsafe.Pointer(my))
	log.Tracef("convert successfully, type: %s", reflect.TypeOf(realPointer))
	err = db.Delete(realPointer).Error
	return err
}
