package dao

import (
	"golang.org/x/crypto/bcrypt"
)

type User struct {
	Dao[User]
	Username   string `gorm:"size:50;uniqueIndex"`
	Password   string `gorm:"size:100"`
	Email      string `gorm:"size:100;uniqueIndex"`
	Status     int    `gorm:"default:0"` // 1:正常 0:禁用
	Avatar     string `gorm:"size:255"`  // 用户头像链接
	AvatarType string `gorm:"size:64"`
}

const (
	UserStatusDisabled = 0
	UserStatusNormal   = 1
)

func (u *User) SetPassword(password string) error {
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	u.Password = string(hashedPassword)
	return nil
}

func (u *User) CheckPassword(password string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(password))
	return err == nil
}
