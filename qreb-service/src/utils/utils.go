package utils

import (
	"bytes"
	"errors"
	"os"
)

func IsFileExisted(filename string) (bool, error) {
	_, err := os.Stat(filename)
	if err != nil {
		if os.IsNotExist(err) {
			return false, nil
		}
		return false, err
	}
	return true, nil
}

func DetermineImageType(fileContent []byte) (string, error) {
	if len(fileContent) < 8 {
		return "", errors.New("file content is too short to determine image type")
	}

	// 检查常见的图片文件类型
	if bytes.HasPrefix(fileContent, []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}) {
		return "image/png", nil
	}
	if bytes.HasPrefix(fileContent, []byte{0xFF, 0xD8}) {
		return "image/jpeg", nil
	}
	if bytes.HasPrefix(fileContent, []byte("GIF87a")) || bytes.HasPrefix(fileContent, []byte("GIF89a")) {
		return "image/gif", nil
	}
	if bytes.HasPrefix(fileContent, []byte("BM")) {
		return "image/bmp", nil
	}
	if bytes.HasPrefix(fileContent, []byte{0x49, 0x49, 0x2A, 0x00}) || bytes.HasPrefix(fileContent, []byte{0x4D, 0x4D, 0x00, 0x2A}) {
		return "image/tiff", nil
	}
	if bytes.HasPrefix(fileContent, []byte{0x00, 0x00, 0x01, 0x00}) {
		return "image/x-icon", nil
	}
	if bytes.HasPrefix(fileContent, []byte{0x52, 0x49, 0x46, 0x46}) && len(fileContent) >= 12 && bytes.HasPrefix(fileContent[8:], []byte("WEBP")) {
		return "image/webp", nil
	}
	if bytes.HasPrefix(fileContent, []byte("<svg")) || bytes.HasPrefix(fileContent, []byte("<?xml")) {
		return "image/svg+xml", nil
	}

	return "", errors.New("unknown or unsupported image type")
}