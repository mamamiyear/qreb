package obs

import (
	"errors"
	log "github.com/sirupsen/logrus"

	"github.com/spf13/viper"
)

// ObjectStorage 定义对象存储接口
// 包含上传、下载、获取列表、删除方法
// 为后续存储操作提供统一的抽象定义
// 方便后续基于不同的存储介质（如本地文件、云存储等）实现具体的存储功能
// 提高代码的可扩展性和可维护性
type ObjectStorage interface {
	// Put 上传文件到指定路径
	// 接收文件内容和目标路径作为参数
	// 返回可能的错误信息
	Put(path string, content []byte) error

	// Get 从指定路径下载文件
	// 接收文件路径作为参数
	// 返回文件内容和可能的错误信息
	Get(path string) ([]byte, error)

	// List 获取指定路径下的文件列表
	// 接收路径作为参数
	// 返回文件列表和可能的错误信息
	List(prefix string) ([]string, error)

	// Delete 删除指定路径下的文件
	// 接收文件路径作为参数
	// 返回可能的错误信息
	Delete(path string) error
}

// SupplierType 定义存储供应商类型
type SupplierType string

const (
	SupplierTypeLocal SupplierType = "local"
	SupplierTypeQiNiu SupplierType = "qiniu"
)

var (
	objectStorage ObjectStorage
)

// Init 初始化对象存储服务
func Init(supplier SupplierType) error {
	switch supplier {
	case SupplierTypeLocal:
		prefix := viper.GetString("storage.obs.local.prefix")
		if prefix == "" {
			log.Errorf("Missing required local storage configuration")
			return errors.New("missing required local storage configuration")
		}
		objectStorage = NewLocalObjectStorage(prefix)
	case SupplierTypeQiNiu:
		accessKey := viper.GetString("storage.obs.qiniu.access_key")
		secretKey := viper.GetString("storage.obs.qiniu.secret_key")
		bucket := viper.GetString("storage.obs.qiniu.bucket")
		domain := viper.GetString("storage.obs.qiniu.domain")
		if accessKey == "" || secretKey == "" || bucket == "" || domain == "" {
			log.Errorf("Missing required QiNiu configuration")
			return errors.New("missing required QiNiu configuration")
		}
		objectStorage = NewQiNiuObjectStorage(accessKey, secretKey, bucket, domain)
	default:
		log.Printf("Unsupported supplier type: %s", supplier)
		return errors.New("unsupported supplier type")
	}
	return nil
}

func GetObs() ObjectStorage {
	if objectStorage == nil {
		log.Error("Object storage objectStorage not initialized")
		return nil
	}
	return objectStorage
}
