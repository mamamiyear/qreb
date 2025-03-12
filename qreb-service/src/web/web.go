package web

import (
	"code.mamaiyear.site/qreb/src/storage/obs"
	"errors"
	"fmt"
	"net/http"
	"time"

	"code.mamaiyear.site/qreb/src/utils"

	"code.mamaiyear.site/qreb/src/common"
	"code.mamaiyear.site/qreb/src/service"
	log "github.com/sirupsen/logrus"

	"code.mamaiyear.site/qreb/src/dao"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type Service struct {
	engine *gin.Engine
	obs    obs.ObjectStorage
}

// responseWriter 自定义的响应写入器，用于获取响应状态码
type responseWriter struct {
	gin.ResponseWriter
	statusCode int
}

// WriteHeader 重写 WriteHeader 方法，记录响应状态码
func (rw *responseWriter) WriteHeader(code int) {
	rw.statusCode = code
	rw.ResponseWriter.WriteHeader(code)
}

func GinLogMiddleware(logger *log.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 记录请求开始时间
		start := time.Now()

		// 保存原始的响应写入器
		writer := c.Writer

		// 创建一个自定义的响应写入器，用于获取响应状态码
		rspWriter := &responseWriter{
			ResponseWriter: writer,
			statusCode:     http.StatusOK,
		}
		c.Writer = rspWriter

		// 继续处理请求
		c.Next()

		// 计算请求处理时间
		latency := time.Since(start)

		// 记录请求日志
		logger.WithFields(log.Fields{
			"client_ip":  c.ClientIP(),
			"method":     c.Request.Method,
			"path":       c.Request.URL.Path,
			"status":     rspWriter.statusCode,
			"latency":    latency,
			"user_agent": c.Request.UserAgent(),
		}).Trace("web service receive request")
	}
}

func (my *Service) Init() error {
	gin.SetMode(gin.ReleaseMode)
	my.engine = gin.New()
	my.engine.Use(GinLogMiddleware(log.StandardLogger()))
	my.obs = obs.GetObs()
	return my.initApi()
}

func (my *Service) daemon() {
	for {
		time.Sleep(time.Minute * 60)
	}
}

func (my *Service) runHttpServer() {
	err := my.engine.Run(fmt.Sprintf(":%d", common.Arguments.HttpServerPort))
	if err != nil {
		log.Fatalf("run http web service failed: %s", err.Error())
	}
}

func (my *Service) runHttpsServer() {
	certExisted, err := utils.IsFileExisted(common.Arguments.CertificateFile)
	if err != nil {
		log.Fatalf("check certificate file failed: %s", err.Error())
	}
	pkeyExisted, err := utils.IsFileExisted(common.Arguments.PrivateKeyFile)
	if err != nil {
		log.Fatalf("check private key file failed: %s", err.Error())
	}

	if certExisted && pkeyExisted {
		err = my.engine.RunTLS(fmt.Sprintf(":%d", common.Arguments.HttpsServerPort), common.Arguments.CertificateFile, common.Arguments.PrivateKeyFile)
		if err != nil {
			log.Fatalf("run https web service failed: %s", err.Error())
		}
	} else {
		log.Infof("not found ssl cert file: %s or pkey file: %s", common.Arguments.CertificateFile, common.Arguments.PrivateKeyFile)
	}
}

func (my *Service) Run() {
	go my.runHttpServer()
	go my.runHttpsServer()
	my.daemon()
}

func (my *Service) initApi() error {
	// 添加 CORS 中间件
	my.engine.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"}, // 允许所有来源，生产环境建议设置具体域名
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           24 * 3600, // 预检请求结果缓存24小时
	}))

	my.engine.GET("/ping", my.Ping)

	api := my.engine.Group("/api")

	// 用户相关API
	api.POST("/users/register", my.ApiUserRegister)
	api.POST("/users/login", my.ApiUserLogin)
	api.POST("/users/logout", AuthMiddleware(), my.ApiUserLogout)

	// 需要认证的API
	authorized := api.Group("/")
	authorized.Use(AuthMiddleware())
	{
		authorized.GET("/users/avatar", my.ApiUserAvatar)
		authorized.POST("/users/avatar", my.ApiUserAvatar)

		authorized.GET("/words", my.ApiWords)
		authorized.GET("/words/:id", my.ApiWords)

		authorized.GET("/records", my.ApiRecords)
		authorized.POST("/records", my.ApiRecords)
		authorized.DELETE("/records", my.ApiRecords)
		authorized.GET("/records/:id", my.ApiRecords)
		authorized.GET("/records/:id/translations", my.ApiRecordTranslations)
	}

	return nil
}

func (my *Service) Ping(ctx *gin.Context) {
	ctx.JSON(http.StatusOK, OkRsp("hello, welcome to access Qreb!"))
}

func (my *Service) ApiRecords(ctx *gin.Context) {
	// 根据方法和参数实现增删改查
	var err error
	method := ctx.Request.Method
	user := ctx.GetUint(UserIDKey)
	if user == 0 {
		log.Errorf("post record but not login")
		ctx.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("please login firstly")))
		return
	}
	switch method {
	case http.MethodGet:
		type GetReq struct {
			ID       uint `uri:"id" json:"id"`
			Page     int  `form:"page" json:"page"`
			PageSize int  `form:"page_size" json:"page_size"`
		}
		var req GetReq
		err = ctx.ShouldBindUri(&req)
		if err != nil {
			log.Errorf("bind uri error: %s\n", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}

		// 获取查询参数
		err = ctx.ShouldBindQuery(&req)
		if err != nil {
			log.Errorf("bind query error: %s\n", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}

		if req.ID == 0 {
			type RecordRsp struct {
				ID      uint   `json:"id" gorm:"column:id"`
				Content string `json:"content" gorm:"column:content"`
			}
			type ListRsp struct {
				Records   []*RecordRsp `json:"records"`
				Total     int64        `json:"total"`
				Page      int          `json:"page"`
				PageSize  int          `json:"page_size"`
				PageCount int          `json:"page_count"`
			}

			// 设置默认分页参数
			if req.Page <= 0 {
				req.Page = 1
			}
			if req.PageSize <= 0 {
				req.PageSize = 10
			}

			var total int64
			// 获取总记录数
			err = dao.GetDb().Model(&dao.Record{}).Where("user_id = ?", user).Count(&total).Error
			if err != nil {
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}

			// 计算总页数
			pageCount := int((total + int64(req.PageSize) - 1) / int64(req.PageSize))

			var rsp = ListRsp{
				Records:   make([]*RecordRsp, 0),
				Total:     total,
				Page:      req.Page,
				PageSize:  req.PageSize,
				PageCount: pageCount,
			}

			// 分页查询
			err = dao.GetDb().Model(&dao.Record{}).
				Select("id", "content").
				Order("created_at DESC").
				Offset((req.Page-1)*req.PageSize).
				Limit(req.PageSize).
				Find(&rsp.Records, "user_id = ?", user).Error

			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					ctx.JSON(http.StatusNotFound, ErrRsp(err))
					return
				}
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}
			ctx.JSON(http.StatusOK, OkRsp(&rsp))
			return
		} else {
			type OneRsp struct {
				ID      uint   `json:"id"`
				Content string `json:"content"`
			}
			record := dao.Record{}
			record.ID = req.ID
			err = dao.GetDb().First(&record, "user_id = ?", user).Error
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					ctx.JSON(http.StatusNotFound, ErrRsp(err))
					return
				}
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}
			var rsp = OneRsp{
				ID:      record.ID,
				Content: record.Content,
			}
			ctx.JSON(http.StatusOK, OkRsp(&rsp))
			return
		}
	case http.MethodPost:
		type PostReq struct {
			Content string `json:"content"`
		}
		var req PostReq
		err = ctx.ShouldBindJSON(&req)
		if err != nil {
			log.Errorf("bind uri error: %s", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		log.Debugf("receive post content: '%s'", req.Content)
		record := dao.Record{
			Content: req.Content,
			UserID:  user,
			Status:  dao.RecordStatusNew,
		}
		err = record.Save()
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
			return
		}
		ctx.JSON(http.StatusOK, OkRsp(&record))

		// 添加到新 record 的处理状态机
		service.GetRecordProcessService().PushRecord(record.ID)
		return
	case http.MethodDelete:
		type DeleteReq struct {
			IDs                 []uint `json:"ids"`
			NoneExtentAsSuccess bool   `header:"x-delete-none-existent-as-success"`
		}
		var req DeleteReq
		err = ctx.ShouldBindJSON(&req)
		if err != nil {
			log.Errorf("bind uri error: %s", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		err = ctx.ShouldBindHeader(&req)
		if err != nil {
			log.Errorf("bind header error: %s", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		if len(req.IDs) == 0 {
			ctx.JSON(http.StatusBadRequest, ErrRsp(fmt.Errorf("need input id of records which you want to delete")))
			return
		}
		records := make([]dao.Record, 0)
		translations := make([]dao.RecordTranslation, 0)
		relations := make([]dao.WordRecordRelation, 0)
		needCheckNoRelationWords := make([]uint, 0)
		for _, index := range req.IDs {
			record := dao.Record{}
			record.ID = index
			records = append(records, record)
		}
		err = dao.GetDb().Transaction(func(tx *gorm.DB) error {
			var txErr error
			txErr = tx.Model(&dao.Record{}).
				Find(&records, "id in ? AND user_id = ?", req.IDs, user).Error
			if txErr != nil {
				return txErr
			}
			txErr = tx.Model(&dao.RecordTranslation{}).
				Find(&translations, "record_id in ?", req.IDs).Error
			if txErr != nil {
				return txErr
			}
			txErr = tx.Model(&dao.WordRecordRelation{}).
				Find(&relations, "record_id in ?", req.IDs).Error
			if txErr != nil {
				return txErr
			}
			if len(records) != len(req.IDs) && !req.NoneExtentAsSuccess {
				notFoundIds := make([]uint, 0)
				for _, reqId := range req.IDs {
					found := false
					for _, record := range records {
						if record.ID == reqId {
							found = true
							break
						}
					}
					if !found {
						notFoundIds = append(notFoundIds, reqId)
					}
				}
				log.Errorf("there are some records (%v) are not found", notFoundIds)
				return fmt.Errorf("%v %w", notFoundIds, gorm.ErrRecordNotFound)
			}
			for _, relation := range relations {
				needCheckNoRelationWords = append(needCheckNoRelationWords, relation.WordID)
			}
			if len(records) > 0 {
				txErr = tx.Delete(&records).Error
				if txErr != nil {
					return txErr
				}
			}
			if len(translations) > 0 {
				txErr = tx.Delete(&translations).Error
				if txErr != nil {
					return txErr
				}
			}
			if len(relations) > 0 {
				txErr = tx.Delete(&relations).Error
				if txErr != nil {
					return txErr
				}
			}

			return nil
		})
		if err != nil {
			log.Errorf("delete failed: %s", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(fmt.Errorf("delete failed: %w", err)))
			return
		}
		if len(needCheckNoRelationWords) > 0 {
			service.GetWordProcessService().PushCheckNoRelationWords(needCheckNoRelationWords)
		}
		ctx.JSON(http.StatusOK, OkRsp("delete records successfully"))
		return
	default:
		log.Warnf("receive a unspport method %s", method)
		ctx.JSON(http.StatusBadRequest, OkRsp(fmt.Sprintf("unspport method %s", method)))
		return
	}
}

func (my *Service) ApiRecordTranslations(ctx *gin.Context) {
	var err error
	method := ctx.Request.Method
	switch method {
	case http.MethodGet:
		type GetReq struct {
			RecordID  uint              `uri:"id" json:"id"`
			Languages []common.Language `form:"lang" json:"languages"`
		}
		type GetRsp map[string]string // key: language, value: translation
		var req GetReq
		err = ctx.ShouldBindUri(&req)
		if err != nil {
			log.Warnf("bind uri failed: %s", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		err = ctx.ShouldBindQuery(&req)
		if err != nil {
			log.Warnf("bind query failed: %s", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		var response GetRsp = make(map[string]string)
		var translations = make([]*dao.RecordTranslation, 0)
		if len(req.Languages) == 0 {
			err = dao.GetDb().Model(&dao.RecordTranslation{}).
				Where("record_id=?", req.RecordID).Find(&translations).Error
		} else {
			err = dao.GetDb().Model(&dao.RecordTranslation{}).
				Where("record_id=? AND language in ?", req.RecordID, req.Languages).Find(&translations).Error
		}
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				ctx.JSON(http.StatusNotFound, ErrRsp(err))
				return
			} else {
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
			}
		}
		for _, translation := range translations {
			response[string(translation.Language)] = translation.Content
		}
		ctx.JSON(http.StatusOK, OkRsp(response))
		return
	default:
		log.Warnf("receive a unspport method %s", method)
		ctx.JSON(http.StatusBadRequest, OkRsp(fmt.Sprintf("unspport method %s", method)))
		return
	}
}

func (my *Service) ApiWords(ctx *gin.Context) {
	var err error
	method := ctx.Request.Method
	user := ctx.GetUint(UserIDKey)
	if user == 0 {
		log.Errorf("post record but not login")
		ctx.JSON(http.StatusUnauthorized, ErrRsp(fmt.Errorf("please login firstly")))
		return
	}
	switch method {
	case http.MethodGet:
		type GetReq struct {
			ID        uint              `uri:"id" json:"id"`
			Page      int               `form:"page" json:"page"`
			PageSize  int               `form:"page_size" json:"page_size"`
			Keyword   string            `form:"keyword" json:"keyword"`
			Languages []common.Language `form:"lang" json:"languages"`
		}
		type WordTranslation struct {
			Language string `json:"language"`
			Content  string `json:"content"`
		}
		type WordExp struct {
			Class        string             `json:"class"`
			Explanation  string             `json:"explanation"`
			Translations []*WordTranslation `json:"translations,omitempty"`
		}
		type WordRsp struct {
			ID              uint       `json:"id"`
			Word            string     `json:"word"`
			Explanations    []*WordExp `json:"explanations"`
			RelationRecords []uint     `json:"relation_records"`
		}
		var req GetReq
		err = ctx.ShouldBindUri(&req)
		if err != nil {
			log.Errorf("bind uri error: %s\n", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}

		// 获取查询参数
		err = ctx.ShouldBindQuery(&req)
		if err != nil {
			log.Errorf("bind query error: %s\n", err.Error())
			ctx.JSON(http.StatusBadRequest, ErrRsp(err))
			return
		}
		if req.ID == 0 { // list
			type ListRsp struct {
				Words     []*WordRsp `json:"words"`
				Total     int64      `json:"total"`
				Page      int        `json:"page"`
				PageSize  int        `json:"page_size"`
				PageCount int        `json:"page_count"`
			}

			// 设置默认分页参数
			if req.Page <= 0 {
				req.Page = 1
			}
			if req.PageSize <= 0 {
				req.PageSize = 10
			}

			var total int64
			// 获取总记录数
			err = dao.GetDb().Model(&dao.Word{}).Where("user_id = ?", user).Count(&total).Error
			if err != nil {
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}
			// 计算总页数
			pageCount := int((total + int64(req.PageSize) - 1) / int64(req.PageSize))

			var rsp = ListRsp{
				Words:     make([]*WordRsp, 0),
				Total:     total,
				Page:      req.Page,
				PageSize:  req.PageSize,
				PageCount: pageCount,
			}

			// 分页查询
			results := make([]*dao.Word, 0)
			query := dao.GetDb().Model(&dao.Word{}).
				Select("id", "content").
				Order("created_at DESC").
				Offset((req.Page - 1) * req.PageSize).
				Limit(req.PageSize)

			if req.Keyword != "" {
				query = query.Where("content LIKE ?", "%"+req.Keyword+"%")
			}

			err = query.Find(&results, "user_id = ?", user).Error
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					ctx.JSON(http.StatusNotFound, ErrRsp(err))
					return
				}
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}

			// 批量获取所有单词的ID用于后续查询
			wordIDs := make([]uint, 0, len(results))
			for _, result := range results {
				wordIDs = append(wordIDs, result.ID)
			}
			// 批量查询所有WordExplanation (单次查询)
			var allExplanations []*dao.WordExplanation
			if err := dao.GetDb().Model(&dao.WordExplanation{}).
				Where("word_id IN ?", wordIDs).
				Find(&allExplanations).Error; err != nil {
				log.Errorf("query all word explanations failed: %s", err.Error())
			}
			// 按word_id分组存储解释
			explanationMap := make(map[uint][]*dao.WordExplanation)
			for _, exp := range allExplanations {
				explanationMap[exp.WordID] = append(explanationMap[exp.WordID], exp)
			}
			// 批量查询所有WordRecordRelation (单次查询)
			var allRelations []*dao.WordRecordRelation
			if err := dao.GetDb().Model(&dao.WordRecordRelation{}).
				Select("word_id", "record_id").
				Where("word_id IN ?", wordIDs).
				Find(&allRelations).Error; err != nil {
				log.Errorf("query all word relations failed: %s", err.Error())
			}
			// 按word_id分组存储关联记录
			relationMap := make(map[uint][]uint)
			for _, rel := range allRelations {
				relationMap[rel.WordID] = append(relationMap[rel.WordID], rel.RecordID)
			}
			// 构建响应结构
			for _, result := range results {
				// 从map中获取对应的解释
				exps := explanationMap[result.ID]
				explanations := make([]*WordExp, 0, len(exps))
				for _, exp := range exps {
					explanations = append(explanations, &WordExp{
						Class:        string(exp.Class),
						Explanation:  exp.Content,
						Translations: nil, // 保持原有结构
					})
				}

				// 从map中获取关联记录
				records := relationMap[result.ID]
				if records == nil {
					records = make([]uint, 0) // 保持切片不为nil
				}

				rsp.Words = append(rsp.Words, &WordRsp{
					ID:              result.ID,
					Word:            result.Content,
					Explanations:    explanations,
					RelationRecords: records,
				})
			}
			ctx.JSON(http.StatusOK, OkRsp(&rsp))
		} else { // get one
			word := dao.Word{}
			word.ID = req.ID
			err = dao.GetDb().First(&word, "user_id = ?", user).Error
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					ctx.JSON(http.StatusNotFound, ErrRsp(err))
					return
				}
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}
			exps := make([]*dao.WordExplanation, 0)
			err = dao.GetDb().Model(&dao.WordExplanation{}).Where("word_id = ?", word.ID).Find(&exps).Error
			if err != nil {
				ctx.JSON(http.StatusInternalServerError, ErrRsp(err))
				return
			}
			explanations := make([]*WordExp, 0)
			for _, exp := range exps {
				wordExp := WordExp{
					Class:        string(exp.Class),
					Explanation:  exp.Content,
					Translations: nil,
				}
				translations := make([]*dao.WordTranslation, 0)
				if len(req.Languages) == 0 {
					dao.GetDb().Model(&dao.WordTranslation{}).Where("word_explanation_id = ?", exp.ID).Find(&translations)
				} else {
					dao.GetDb().Model(&dao.WordTranslation{}).Where("word_explanation_id = ? AND language in ?", exp.ID, req.Languages).Find(&translations)
				}
				if len(translations) > 0 {
					wordExp.Translations = make([]*WordTranslation, len(translations))
					for i, translation := range translations {
						wordExp.Translations[i] = &WordTranslation{
							Language: string(translation.Language),
							Content:  translation.Content,
						}
					}
				}
				explanations = append(explanations, &wordExp)
			}
			records := make([]uint, 0)
			err = dao.GetDb().Model(&dao.WordRecordRelation{}).
				Select("record_id").
				Where("word_id = ?", word.ID).
				Find(&records).Error
			if err != nil {
				log.Errorf("get relation records of word(%d) failed: %s", word.ID, err.Error())
			}
			var rsp = WordRsp{
				ID:              word.ID,
				Word:            word.Content,
				Explanations:    explanations,
				RelationRecords: records,
			}
			ctx.JSON(http.StatusOK, OkRsp(&rsp))
			return
		}
	default:
		log.Warnf("receive a unspport method %s", method)
		ctx.JSON(http.StatusBadRequest, OkRsp(fmt.Sprintf("unspport method %s", method)))
		return
	}
}
