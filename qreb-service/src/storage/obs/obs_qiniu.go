package obs

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"time"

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
	// 自动选择存储区域
	cfg := storage.Config{
		UseHTTPS:      true,
		UseCdnDomains: false,
	}
	// 指定空间区域，如果不确定区域，可以使用 Zone_z0 默认华东区域
	// 或者使用 AutoZone 自动获取区域
	cfg.Zone, _ = storage.GetZone(accessKey, bucket)

	return &QiNiuObjectStorage{
		cfg:    &cfg,
		mac:    auth.New(accessKey, secretKey),
		bucket: bucket,
		domain: domain,
	}
}

// Put 实现文件上传到七牛云
func (qs *QiNiuObjectStorage) Put(path string, content []byte) error {
	// 创建上传策略
	putPolicy := storage.PutPolicy{
		Scope:      qs.bucket + ":" + path, // 指定上传的目标资源空间和文件名
		ReturnBody: `{"key":"$(key)","hash":"$(etag)","size":$(fsize),"mimeType":"$(mimeType)"}`,
		Expires:    7200, // 上传凭证有效期
	}
	// 生成上传凭证
	upToken := putPolicy.UploadToken(qs.mac)

	// 创建表单上传的对象
	formUploader := storage.NewFormUploader(qs.cfg)
	ret := storage.PutRet{}

	// 创建上传额外选项
	putExtra := storage.PutExtra{}

	// 执行上传操作
	err := formUploader.Put(
		context.Background(),
		&ret, upToken, path,
		io.NopCloser(&ByteReader{content, 0}),
		int64(len(content)),
		&putExtra,
	)
	if err != nil {
		return fmt.Errorf("failed to upload file: %w", err)
	}
	return nil
}

// Get 实现从七牛云下载文件
func (qs *QiNiuObjectStorage) Get(path string) ([]byte, error) {
	// 构建私有空间访问链接
	deadline := time.Now().Add(time.Second * 3600).Unix() // 1小时有效期
	privateBucketURL := storage.MakePrivateURL(qs.mac, qs.domain, path, deadline)

	// 创建HTTP客户端
	client := &http.Client{}
	req, err := http.NewRequest("GET", privateBucketURL, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	// 发送请求
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to download file: %w", err)
	}
	defer resp.Body.Close()

	// 检查响应状态
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to download file, status code: %d", resp.StatusCode)
	}

	// 读取响应内容
	return io.ReadAll(resp.Body)
}

// List 实现获取七牛云指定前缀的文件列表
func (qs *QiNiuObjectStorage) List(prefix string) ([]string, error) {
	// 创建文件管理器
	bucketManager := storage.NewBucketManager(qs.mac, qs.cfg)

	// 列举文件参数
	limit := 1000 // 单次列举的最大数量
	delimiter := "" // 指定目录分隔符，列出目录下的所有文件
	marker := "" // 上一次列举返回的位置标记，首次请求时为空

	// 执行列举操作
	entries, _, nextMarker, hasNext, err := bucketManager.ListFiles(qs.bucket, prefix, delimiter, marker, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to list files: %w", err)
	}

	// 提取文件名
	var files []string
	for _, entry := range entries {
		files = append(files, entry.Key)
	}

	// 如果还有更多文件，可以使用nextMarker继续列举
	for hasNext {
		entries, _, nextMarker, hasNext, err = bucketManager.ListFiles(qs.bucket, prefix, delimiter, nextMarker, limit)
		if err != nil {
			return nil, fmt.Errorf("failed to list more files: %w", err)
		}

		for _, entry := range entries {
			files = append(files, entry.Key)
		}
	}

	return files, nil
}

// Delete 实现删除七牛云上的文件
func (qs *QiNiuObjectStorage) Delete(path string) error {
	// 创建文件管理器
	bucketManager := storage.NewBucketManager(qs.mac, qs.cfg)

	// 执行删除操作
	err := bucketManager.Delete(qs.bucket, path)
	if err != nil {
		// 检查错误类型
		if e, ok := err.(*storage.ErrorInfo); ok {
			// 如果是资源不存在错误(612)，可以认为删除成功
			if e.Code == 612 {
				return nil
			}
		}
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
