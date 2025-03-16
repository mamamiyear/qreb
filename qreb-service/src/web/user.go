package web

import (
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"strings"

	"code.mamaiyear.site/qreb/src/dao"
	"code.mamaiyear.site/qreb/src/utils"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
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
			"avatar":   user.Avatar,
		},
	}))
}

// ApiUserLogout 添加用户登出API
func (my *Service) ApiUserLogout(ctx *gin.Context) {
	// 由于使用的是JWT，服务端不需要维护session
	// 客户端只需要删除本地存储的token即可
	ctx.JSON(http.StatusOK, OkRsp("logout successfully"))
}

// ApiUserAvatar 添加用户更新头像API
func (my *Service) ApiUserAvatar(ctx *gin.Context) {
	var err error
	method := ctx.Request.Method
	switch method {
	case http.MethodGet:
		var req struct {
			Name string `uri:"name"`
		}
		err = ctx.ShouldBindUri(&req)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		filePath := fmt.Sprintf("users/avatars/%s", req.Name)
		avatarBytes, err := my.obs.Get(filePath)
		if err != nil {
			ctx.JSON(http.StatusNotFound, ErrRsp(fmt.Errorf("头像文件未找到: %v", err)))
			return
		}
		avatarType, _ := utils.DetermineImageType(avatarBytes)
		ctx.Data(http.StatusOK, avatarType, avatarBytes)
	case http.MethodPost:
		var rsp struct {
			Avatar string `json:"avatar"`
		}
		userID := ctx.GetUint(UserIDKey)
		if userID == 0 {
			ctx.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("请先登录")))
			return
		}
		user := &dao.User{}
		user.ID = userID
		err = user.Load()
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(fmt.Errorf("获取用户信息失败: %v", err)))
			return
		}

		var file *multipart.FileHeader
		file, err = ctx.FormFile("avatar")
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrRsp(fmt.Errorf("获取头像文件失败: %v", err)))
			return
		}

		fileContent, err := file.Open()
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(fmt.Errorf("打开头像文件失败: %v", err)))
			return
		}
		defer fileContent.Close()

		fileBytes, err := io.ReadAll(fileContent)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(fmt.Errorf("读取头像文件失败: %v", err)))
			return
		}
		guid, err := uuid.NewUUID()
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(fmt.Errorf("生成头像文件失败: %v", err)))
			return
		}
		fileName := guid.String()
		filePath := fmt.Sprintf("users/avatars/%s", fileName)
		if err := my.obs.Put(filePath, fileBytes); err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(fmt.Errorf("保存头像文件失败: %v", err)))
			return
		}

		_, err = utils.DetermineImageType(fileBytes)
		if err != nil {
			ctx.JSON(http.StatusForbidden, ErrRsp(fmt.Errorf("头像文件类型不支持: %v", err)))
			return
		}

		if user.Avatar != "" {
			_ = my.obs.Delete(fmt.Sprintf("users/avatars/%s", user.Avatar))
		}

		user.Avatar = fileName
		if err := user.Save(); err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(fmt.Errorf("更新用户头像失败: %v", err)))
			return
		}
		rsp.Avatar = user.Avatar
		ctx.JSON(http.StatusOK, OkRsp(rsp))
	default:
		ctx.JSON(http.StatusMethodNotAllowed, ErrRsp(fmt.Errorf("not support the method: %s", method)))
	}
}
