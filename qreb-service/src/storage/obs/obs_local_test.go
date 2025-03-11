package obs

import (
	"os"
	"path/filepath"
	"testing"
)

func TestPutBasic(t *testing.T) {
	storage := NewLocalObjectStorage("obs_local_prefix")
	fileContent := []byte("test content")
	filePath := "/user/test_file.txt"
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}
	defer os.RemoveAll(filepath.Dir(filepath.Join(storage.defaultPrefix, filePath)))
	// 检查文件是否存在
	fullPath := filepath.Join(storage.defaultPrefix, filePath)
	if _, err := os.Stat(fullPath); os.IsNotExist(err) {
		t.Errorf("File should exist after upload")
	}
}

func TestGetBasic(t *testing.T) {
	storage := NewLocalObjectStorage("obs_local_prefix")
	fileContent := []byte("test content")
	filePath := "/user/test_file.txt"
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}
	defer os.RemoveAll(filepath.Dir(filepath.Join(storage.defaultPrefix, filePath)))
	downloadedContent, err := storage.Get(filePath)
	if err != nil {
		t.Errorf("Get failed: %v", err)
	}
	if string(downloadedContent) != string(fileContent) {
		t.Errorf("Downloaded content does not match uploaded content")
	}
}

func TestListBasic(t *testing.T) {
	storage := NewLocalObjectStorage("obs_local_prefix")
	fileContent := []byte("test content")
	filePath := "/user/test_file.txt"
	err := storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}
	defer os.RemoveAll(filepath.Dir(filepath.Join(storage.defaultPrefix, filePath)))
	files, err := storage.List(storage.defaultPrefix)
	if err != nil {
		t.Errorf("List failed: %v", err)
	}
	if len(files) == 0 {
		t.Errorf("List should return at least one file")
	}
}

func TestDeleteBasic(t *testing.T) {
	var err error
	storage := NewLocalObjectStorage("obs_local_prefix")
	fileContent := []byte("test content")
	filePath := "/user/test_file.txt"
	err = storage.Put(filePath, fileContent)
	if err != nil {
		t.Errorf("Put failed: %v", err)
	}
	defer os.RemoveAll(filepath.Dir(filepath.Join(storage.defaultPrefix, filePath)))

	err = storage.Delete(filePath)
	if err != nil {
		t.Errorf("Delete failed: %v", err)
	}
	fullPath := filepath.Join(storage.defaultPrefix, filePath)
	_, err = os.Stat(fullPath)
	if os.IsExist(err) {
		t.Errorf("File should not exist after deletion")
	}
	// 检查用户目录是否为空
	if _, err := os.Stat(filepath.Dir(fullPath)); !os.IsNotExist(err) {
		entries, err := os.ReadDir(filepath.Dir(fullPath))
		if err != nil {
			t.Errorf("Failed to read directory: %v", err)
		}
		if len(entries) == 0 {
			_, err := os.Stat(filepath.Dir(fullPath))
			if !os.IsNotExist(err) {
				t.Errorf("Empty directory should be deleted")
			}
		}
	}

}
