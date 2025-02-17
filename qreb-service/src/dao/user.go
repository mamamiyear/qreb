package dao

import (
	"golang.org/x/crypto/bcrypt"
)

type User struct {
	Dao[User]
	Username string `gorm:"size:50;uniqueIndex"`
	Password string `gorm:"size:100"`
	Email    string `gorm:"size:100;uniqueIndex"`
	Status   int    `gorm:"default:1"` // 1:正常 0:禁用
}

const (
	UserStatusNormal   = 1
	UserStatusDisabled = 0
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
