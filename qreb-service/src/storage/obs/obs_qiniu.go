package obs

import (
	"context"
	"fmt"
	"io"
	"net/http"

	"github.com/qiniu/go-sdk/v7/auth"
	"github.com/qiniu/go-sdk/v7/storage"
)

// QiNiuObjectStorage 基于七牛云对象存储实现 ObjectStorage 接口
type QiNiuObjectStorage struct {
	cfg    *storage.Config
	mac    *auth.Credentials
	bucket string
	domain string
}

// NewQiNiuObjectStorage 创建七牛云对象存储实例
func NewQiNiuObjectStorage(accessKey, secretKey, bucket, domain string) *QiNiuObjectStorage {
	cfg := &storage.Config{
		UseHTTPS: true,
		Zone:     &storage.ZoneHuadong,
	}

	return &QiNiuObjectStorage{
		cfg:    cfg,
		mac:    auth.New(accessKey, secretKey),
		bucket: bucket,
		domain: domain,
	}
}

// Put 实现文件上传到七牛云
func (qs *QiNiuObjectStorage) Put(path string, content []byte) error {
	putPolicy := storage.PutPolicy{
		Scope: qs.bucket,
	}
	upToken := putPolicy.UploadToken(qs.mac)

	formUploader := storage.NewFormUploader(qs.cfg)
	ret := storage.PutRet{}

	err := formUploader.Put(
		context.Background(),
		&ret, upToken, path,
		io.NopCloser(&ByteReader{content, 0}),
		int64(len(content)),
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to upload file: %w", err)
	}
	return nil
}

// Get 实现从七牛云下载文件
func (qs *QiNiuObjectStorage) Get(path string) ([]byte, error) {
	url := fmt.Sprintf("%s/%s", qs.domain, path)
	resp, err := http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("failed to download file: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to download file, status code: %d", resp.StatusCode)
	}

	return io.ReadAll(resp.Body)
}

// List 实现获取七牛云指定前缀的文件列表
func (qs *QiNiuObjectStorage) List(prefix string) ([]string, error) {
	bucketManager := storage.NewBucketManager(qs.mac, qs.cfg)

	entries, _, _, _, err := bucketManager.ListFiles(qs.bucket, prefix, "", "", 1000)
	if err != nil {
		return nil, fmt.Errorf("failed to list files: %w", err)
	}

	var files []string
	for _, entry := range entries {
		files = append(files, entry.Key)
	}

	return files, nil
}

// Delete 实现删除七牛云上的文件
func (qs *QiNiuObjectStorage) Delete(path string) error {
	bucketManager := storage.NewBucketManager(qs.mac, qs.cfg)

	err := bucketManager.Delete(qs.bucket, path)
	if err != nil {
		return fmt.Errorf("failed to delete file: %w", err)
	}

	return nil
}

// ByteReader 封装字节切片为 io.Reader
type ByteReader struct {
	data []byte
	pos  int
}

func (r *ByteReader) Read(p []byte) (n int, err error) {
	if r.pos >= len(r.data) {
		return 0, io.EOF
	}
	n = copy(p, r.data[r.pos:])
	r.pos += n
	return n, nil
}
