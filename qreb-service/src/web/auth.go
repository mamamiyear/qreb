package web

import (
	"fmt"
	"net/http"
	"strings"

	"code.mamaiyear.site/qreb/src/dao"
	"code.mamaiyear.site/qreb/src/utils"
	"github.com/gin-gonic/gin"
)

const UserIDKey = "userID"

func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("unauthrized")))
			c.Abort()
			return
		}

		parts := strings.SplitN(authHeader, " ", 2)
		if !(len(parts) == 2 && parts[0] == "Bearer") {
			c.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("the authorized format is illegal")))
			c.Abort()
			return
		}

		claims, err := utils.ParseToken(parts[1])
		if err != nil {
			c.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("invalid token")))
			c.Abort()
			return
		}

		c.Set(UserIDKey, claims.UserID)
		c.Next()
	}
}

// ApiUserRegister 添加用户注册API
func (my *Service) ApiUserRegister(ctx *gin.Context) {
	type RegisterReq struct {
		Username string `json:"username" binding:"required,min=3,max=50"`
		Password string `json:"password" binding:"required,min=6"`
		Email    string `json:"email" binding:"required,email"`
	}

	var req RegisterReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrRsp(err))
		return
	}

	// 检查用户名是否已存在
	var existingUser dao.User
	if err := dao.GetDb().Where("username = ?", req.Username).First(&existingUser).Error; err == nil {
		ctx.JSON(http.StatusBadRequest, ErrRsp(fmt.Errorf("the username already existed")))
		return
	}

	user := dao.User{
		Username: req.Username,
		Email:    req.Email,
		Status:   dao.UserStatusDisabled,
	}

	if err := user.SetPassword(req.Password); err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
		return
	}

	if err := user.Save(); err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
		return
	}

	ctx.JSON(http.StatusOK, OkRsp(gin.H{
		"id":       user.ID,
		"username": user.Username,
		"email":    user.Email,
	}))
}

// ApiUserLogin 添加用户登录API
func (my *Service) ApiUserLogin(ctx *gin.Context) {
	type LoginReq struct {
		Username string `json:"username" binding:"required"`
		Password string `json:"password" binding:"required"`
	}

	var req LoginReq
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrRsp(err))
		return
	}

	var user dao.User
	if err := dao.GetDb().Where("username = ?", req.Username).First(&user).Error; err != nil {
		ctx.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("incorrect username or password")))
		return
	}

	if !user.CheckPassword(req.Password) {
		ctx.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("incorrect username or password")))
		return
	}

	if user.Status != dao.UserStatusNormal {
		ctx.JSON(http.StatusForbidden, ErrRsp(fmt.Errorf("the account has been disabled")))
		return
	}

	token, err := utils.GenerateToken(user.ID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
		return
	}

	ctx.JSON(http.StatusOK, OkRsp(gin.H{
		"token": token,
		"user": gin.H{
			"id":       user.ID,
			"username": user.Username,
			"email":    user.Email,
		},
	}))
}

// ApiUserLogout 添加用户登出API
func (my *Service) ApiUserLogout(ctx *gin.Context) {
	// 由于使用的是JWT，服务端不需要维护session
	// 客户端只需要删除本地存储的token即可
	ctx.JSON(http.StatusOK, OkRsp("logout successfully"))
}
