package utils

import (
	"bytes"
	"fmt"
	"github.com/natefinch/lumberjack"
	log "github.com/sirupsen/logrus"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// DefaultFormatter 自定义日志格式化器结构体
type DefaultFormatter struct{}

// Format 实现 logrus.Formatter 接口的 Format 方法
func (f *DefaultFormatter) Format(entry *log.Entry) (buf []byte, err error) {
	// 创建一个字节缓冲区用于存储格式化后的日志内容
	var b *bytes.Buffer
	if entry.Buffer != nil {
		b = entry.Buffer
	} else {
		b = &bytes.Buffer{}
	}

	// 格式化时间，按照 [YYYY-MM-DD HH:MM:SS.sss] 的格式
	timestamp := entry.Time.Format("2006-01-02 15:04:05.000")
	// 格式化日志级别，转换为大写并包裹在方括号中
	level := fmt.Sprintf("%s", strings.ToUpper(entry.Level.String()))
	// 获取日志打印文件与行号
	file := entry.Caller.File
	line := entry.Caller.Line

	// 获取当前工作目录
	currentDir, err := os.Getwd()
	if err != nil {
		// 如果获取工作目录失败，使用绝对路径
		file = filepath.Base(file)
	} else {
		// 将文件绝对路径转换为相对路径
		relPath, err := filepath.Rel(currentDir, file)
		if err != nil {
			// 如果转换失败，使用绝对路径
			file = filepath.Base(file)
		} else {
			file = relPath
		}
	}

	// 获取日志消息
	message := entry.Message

	// 将格式化后的时间、日志级别和消息写入缓冲区
	_, _ = fmt.Fprintf(b, "[%s][%s][%s:%d] %s", timestamp, level, file, line, message)

	// 处理 fields
	if len(entry.Data) > 0 {
		b.WriteString(" | Data: {")
		first := true
		for key, value := range entry.Data {
			if !first {
				b.WriteByte(',')
			}
			// 自定义 fields 输出格式，这里使用 key=value 的形式
			fmt.Fprintf(b, "%s=%v", key, value)
			first = false
		}
		b.WriteString("}")
	}

	b.WriteByte('\n')
	// 返回格式化后的日志内容
	buf = b.Bytes()
	return buf, nil
}

func InitLogger(logFileName string, logLevel log.Level) {

	// 设置日志文件滚动输入句柄
	jack := &lumberjack.Logger{
		Filename:   logFileName, // 日志文件名称
		MaxSize:    1,           // 每个日志文件最大大小（单位：MB）
		MaxBackups: 3,           // 最多保留的旧日志文件数量
		MaxAge:     1,           // 日志文件最多保留的天数
		Compress:   false,       // 是否压缩旧日志文件
		LocalTime:  true,        // 后缀使用本地时区
	}
	log.SetReportCaller(true)
	log.SetLevel(logLevel)
	log.SetOutput(io.MultiWriter(jack, os.Stdout))
	log.SetFormatter(&DefaultFormatter{})
}
