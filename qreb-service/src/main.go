package main

import (
	"code.mamaiyear.site/qreb/src/ai"
	"code.mamaiyear.site/qreb/src/common"
	"code.mamaiyear.site/qreb/src/dao"
	"code.mamaiyear.site/qreb/src/service"
	"code.mamaiyear.site/qreb/src/utils"
	"code.mamaiyear.site/qreb/src/web"
	"fmt"
	log "github.com/sirupsen/logrus"
	"github.com/spf13/viper"
)

func main() {
	var err error

	common.ParseArguments()

	var logLevel = log.InfoLevel
	if common.Arguments.IsDebugMode {
		logLevel = log.TraceLevel
	}
	utils.InitLogger("qreb.log", logLevel)
	log.Info("Qreb Start!")

	// 读取配置文件
	viper.SetConfigFile(common.Arguments.RuntimeConfig)
	if err := viper.ReadInConfig(); err != nil {
		panic(fmt.Errorf("fatal error config file: %w", err))
	}

	err = dao.InitDatabase()
	if err != nil {
		log.Fatalf("init database failed: %s", err.Error())
	} else {
		log.Info("init database successfully.")
	}

	err = ai.Init(ai.SupplierVolcano)
	if err != nil {
		panic(err)
	}
	service.InitRecordProcessService()
	service.InitWordProcessService()

	webService := web.Service{}
	err = webService.Init()
	if err != nil {
		log.Fatalf("init web service failed: %s", err.Error())
	} else {
		log.Info("init web service successfully.")
	}
	err = webService.Run(fmt.Sprintf(":%d", common.Arguments.ServerPort))
	if err != nil {
		log.Fatalf("run web service failed: %s", err.Error())
	} else {
		log.Info("run web service successfully.")
	}

	log.Info("Qreb, Started!")
}
