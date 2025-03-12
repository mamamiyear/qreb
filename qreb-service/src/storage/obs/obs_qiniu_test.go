package obs

import (
	"github.com/spf13/viper"
	"testing"
)

func setupQiniuTest(t *testing.T) *QiNiuObjectStorage {
	// 设置配置文件路径
	configPath := "../../../qreb.rc.yaml"
	// 读取配置文件
	viper.SetConfigFile(configPath)
	if err := viper.ReadInConfig(); err != nil {
		t.Fatalf("Failed to read config file: %v", err)
	}

	// 从配置文件获取七牛云配置
	accessKey := viper.GetString("storage.obs.qiniu.access_key")
	secretKey := viper.GetString("storage.obs.qiniu.secret_key")
	bucket := viper.GetString("storage.obs.qiniu.bucket")
	domain := viper.GetString("storage.obs.qiniu.domain")

	if accessKey == "" || secretKey == "" || bucket == "" || domain == "" {
		t.Fatalf("Missing required QiNiu configuration")
	}

	return NewQiNiuObjectStorage(accessKey, secretKey, bucket, domain)
}

func TestQiniuPutBasic(t *testing.T) {
	storage := setupQiniuTest(t)
	fileContent := []byte("test content for qiniu")
	filePath := "/test/qiniu_test_file.txt"

	// 上传文件
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}

	// 测试完成后清理文件
	defer storage.Delete(filePath)

	// 验证文件是否上传成功（通过尝试获取文件）
	_, err = storage.Get(filePath)
	if err != nil {
		t.Errorf("File should exist after upload: %v", err)
	}
}

func TestQiniuGetBasic(t *testing.T) {
	storage := setupQiniuTest(t)
	fileContent := []byte("test content for qiniu get")
	filePath := "/test/qiniu_test_get_file.txt"

	// 上传文件
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}

	// 测试完成后清理文件
	defer storage.Delete(filePath)

	// 获取文件内容
	downloadedContent, err := storage.Get(filePath)
	if err != nil {
		t.Errorf("Get failed: %v", err)
	}

	// 验证内容是否一致
	if string(downloadedContent) != string(fileContent) {
		t.Errorf("Downloaded content does not match uploaded content")
	}
}

func TestQiniuListBasic(t *testing.T) {
	storage := setupQiniuTest(t)
	fileContent := []byte("test content for qiniu list")
	filePath := "/test/qiniu_test_list_file.txt"

	// 上传文件
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}

	// 测试完成后清理文件
	defer storage.Delete(filePath)

	// 获取文件列表
	files, err := storage.List("/test")
	if err != nil {
		t.Errorf("List failed: %v", err)
	}

	// 验证列表中包含上传的文件
	found := false
	for _, file := range files {
		if file == filePath || file == filePath[1:] { // 七牛可能会去掉前导斜杠
			found = true
			break
		}
	}

	if !found {
		t.Errorf("List should contain the uploaded file")
	}
}

func TestQiniuDeleteBasic(t *testing.T) {
	storage := setupQiniuTest(t)
	fileContent := []byte("test content for qiniu delete")
	filePath := "/test/qiniu_test_delete_file.txt"

	// 上传文件
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}

	// 删除文件
	err = storage.Delete(filePath)
	if err != nil {
		t.Errorf("Delete failed: %v", err)
	}

	// 验证文件是否已删除（通过尝试获取文件）
	_, err = storage.Get(filePath)
	if err == nil {
		t.Errorf("File should not exist after deletion")
	}
}