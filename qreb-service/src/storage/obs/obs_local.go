package obs

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
)

// LocalObjectStorage 基于本地文件实现 ObjectStorage 接口
// 提供文件上传、下载、列表获取和删除功能
// 使用 Go 标准库进行文件操作
// 确保文件路径的正确性和操作的原子性
type LocalObjectStorage struct {
	defaultPrefix string
}

// NewLocalObjectStorage 创建一个新的 LocalObjectStorage 实例
func NewLocalObjectStorage(prefix string) *LocalObjectStorage {
	return &LocalObjectStorage{
		defaultPrefix: prefix,
	}
}

// Put 实现上传文件到指定路径的方法
// 接收文件内容和目标路径作为参数
// 使用 file.Write 方法将文件内容写入指定路径
// 返回可能的错误信息
// 增加默认前缀字段
// var defaultPrefix = "/your/default/prefix"
func (ls *LocalObjectStorage) Put(path string, content []byte) error {
	path = filepath.Join(ls.defaultPrefix, path)
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return fmt.Errorf("failed to create directory: %w", err)
	}
	file, err := os.Create(path)
	if err != nil {
		return err
	}
	defer file.Close()
	_, err = file.Write(content)
	return err
}

// Get 实现从指定路径下载文件的方法
// 接收文件路径作为参数
// 使用 ioutil.ReadFile 方法读取指定路径的文件内容
// 返回文件内容和可能的错误信息
func (ls *LocalObjectStorage) Get(path string) ([]byte, error) {
	path = filepath.Join(ls.defaultPrefix, path)
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	return io.ReadAll(file)
}

// List 实现获取指定路径下文件列表的方法
// 接收路径作为参数
// 使用 filepath.Walk 方法遍历指定路径下的所有文件
// 返回文件列表和可能的错误信息
func (ls *LocalObjectStorage) List(prefix string) ([]string, error) {
	var files []string
	err := filepath.Walk(prefix, func(filePath string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if !info.IsDir() {
			files = append(files, filePath)
		}
		return nil
	})

	return files, err
}

// Delete 实现删除指定路径下文件的方法
// 接收文件路径作为参数
// 使用 os.Remove 方法删除指定路径的文件
// 返回可能的错误信息
func (ls *LocalObjectStorage) Delete(path string) error {
	path = filepath.Join(ls.defaultPrefix, path)
	err := os.Remove(path)
	if err != nil {
		return err
	}
	dir := filepath.Dir(path)
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	if len(entries) == 0 {
		err = os.Remove(dir)
		if err != nil {
			return err
		}
	}
	return nil
}
